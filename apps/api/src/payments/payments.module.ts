import { BadRequestException, Body, ConflictException, Controller, Get, HttpCode, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { IsBoolean } from 'class-validator';
import { randomUUID } from 'node:crypto';
import { type CurrentUser, User } from '../auth/auth.guard.js';
import { BookingsModule } from '../bookings/bookings.module.js';
import { BookingsService } from '../bookings/bookings.service.js';
import { isDuplicate } from '../common/db-errors.js';
import { PrismaService } from '../common/prisma.service.js';
import { createProvider, PaymentProvider } from './provider.js';

export class MockResultDto {
  @IsBoolean() success: boolean;
}

@Injectable()
export class PaymentsService {
  constructor(private db: PrismaService, private bookings: BookingsService, private provider: PaymentProvider) {}

  /** Mở giao dịch đặt cọc, hoặc dùng lại giao dịch đang chờ của đơn. */
  async startDeposit(bookingId: string, user: CurrentUser) {
    const b = await this.db.booking.findFirst({ where: { id: bookingId, guestId: user.id } });
    if (!b) throw new NotFoundException('Không tìm thấy đơn');
    if (b.status !== 'PENDING_DEPOSIT') throw new ConflictException('Đơn này không còn chờ đặt cọc');
    if (b.holdExpiresAt <= new Date()) throw new ConflictException('Đơn đã quá hạn đặt cọc');
    const pending = () => this.db.payment.findFirst({ where: { bookingId, kind: 'DEPOSIT', status: 'PENDING' } });
    let payment = await pending();
    if (!payment) {
      try {
        payment = await this.db.payment.create({ data: { bookingId, kind: 'DEPOSIT', amount: b.depositAmount, provider: this.provider.name, providerRef: randomUUID() } });
      } catch (e) {
        // Hai lần bấm cùng lúc: lần sau dùng giao dịch mà lần trước vừa tạo
        payment = isDuplicate(e) ? await pending() : null;
        if (!payment) throw e;
      }
    }
    return { url: await this.provider.checkoutUrl({ providerRef: payment.providerRef, amount: payment.amount, bookingCode: b.code }) };
  }

  /** Ghi nhận kết quả từ cổng thanh toán. Gọi lại nhiều lần với cùng mã vẫn chỉ có tác dụng một lần. */
  async settle(providerRef: string, success: boolean, amount: number) {
    return this.db.$transaction(async (tx) => {
      const payment = await tx.payment.findUnique({ where: { providerRef } });
      if (!payment) throw new NotFoundException('Không tìm thấy giao dịch');
      if (payment.amount !== amount) throw new BadRequestException('Số tiền không khớp');
      const { count } = await tx.payment.updateMany({ where: { providerRef, status: 'PENDING' }, data: { status: success ? 'SUCCEEDED' : 'FAILED', settledAt: new Date() } });
      if (!count || !success) return { bookingId: payment.bookingId };
      const id = payment.bookingId;
      if (await this.bookings.move(tx, id, 'PENDING_DEPOSIT', 'DEPOSIT_PAID', null, 'Đã nhận tiền cọc')) return { bookingId: id };
      // Tiền tới sau khi đơn đã hết hạn hoặc bị hủy: phải hoàn lại đủ
      for (const from of ['EXPIRED', 'CANCELLED'] as const) {
        if (await this.bookings.move(tx, id, from, 'REFUND_PENDING', null, 'Nhận cọc sau khi đơn đã đóng, cần hoàn tiền', payment.amount)) return { bookingId: id };
      }
      throw new ConflictException('Trạng thái đơn không cho phép ghi nhận tiền cọc');
    });
  }

  async mock(ref: string, user: CurrentUser) {
    const p = await this.db.payment.findFirst({ where: { providerRef: ref, provider: 'mock', booking: { guestId: user.id } }, include: { booking: { select: { code: true } } } });
    if (!p || this.provider.name !== 'mock') throw new NotFoundException('Không tìm thấy giao dịch');
    return { amount: p.amount, status: p.status, bookingId: p.bookingId, bookingCode: p.booking.code };
  }
}

@Controller()
export class PaymentsController {
  constructor(private payments: PaymentsService) {}

  @Post('bookings/:id/deposit') @HttpCode(200)
  deposit(@Param('id', ParseUUIDPipe) id: string, @User() user: CurrentUser) { return this.payments.startDeposit(id, user); }

  @Get('payments/mock/:ref')
  mock(@Param('ref', ParseUUIDPipe) ref: string, @User() user: CurrentUser) { return this.payments.mock(ref, user); }

  @Post('payments/mock/:ref') @HttpCode(200)
  async finish(@Param('ref', ParseUUIDPipe) ref: string, @User() user: CurrentUser, @Body() dto: MockResultDto) {
    const { amount } = await this.payments.mock(ref, user);
    return this.payments.settle(ref, dto.success, amount);
  }
}

@Module({ imports: [BookingsModule], controllers: [PaymentsController], providers: [PaymentsService, { provide: PaymentProvider, useFactory: createProvider }], exports: [PaymentsService] })
export class PaymentsModule {}
