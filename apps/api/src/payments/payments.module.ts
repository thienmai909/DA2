import { BadRequestException, Body, ConflictException, Controller, Get, HttpCode, Injectable, Logger, Module, NotFoundException, Param, Post, Query, Req } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { IsBoolean } from 'class-validator';
import type { Request } from 'express';
import { randomUUID } from 'node:crypto';
import { IdPipe } from '../common/id.pipe.js';
import { AdsModule, AdsService } from '../ads/ads.module.js';
import { type CurrentUser, Public, Roles, User } from '../auth/auth.guard.js';
import { BookingsModule } from '../bookings/bookings.module.js';
import { BookingsService } from '../bookings/bookings.service.js';
import { monthRange } from '../commission/commission.module.js';
import { audit } from '../common/audit.js';
import { formatDate, today } from '../common/dates.js';
import { isDuplicate } from '../common/db-errors.js';
import { env } from '../common/env.js';
import { PrismaService } from '../common/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { createProvider, PaymentProvider } from './provider.js';
import { VnpayProvider } from './vnpay.js';

export class MockResultDto {
  @IsBoolean() success: boolean;
}
type Params = Record<string, unknown>;
interface Settled { outcome: 'paid' | 'failed' | 'needs_refund' | 'already'; bookingId: string | null; adOrderId: string | null }

@Injectable()
export class PaymentsService {
  private log = new Logger(PaymentsService.name);
  constructor(private db: PrismaService, private bookings: BookingsService, private ads: AdsService, private provider: PaymentProvider) {}

  /** Mỗi lần mở cổng là một giao dịch với mã riêng, vì VNPay không nhận mã trùng trong ngày. Số tiền lấy từ CSDL, không nhận từ trình duyệt. */
  private async open(target: { bookingId: string } | { adOrderId: string }, amount: number, code: string, ip: string, expiresAt: Date) {
    const providerRef = randomUUID().replaceAll('-', '');
    await this.db.payment.create({ data: { ...target, kind: 'bookingId' in target ? 'DEPOSIT' : 'AD', amount, provider: this.provider.name, providerRef } });
    return { url: this.provider.checkoutUrl({ providerRef, amount, code, ip, expiresAt }) };
  }

  async startDeposit(bookingId: string, user: CurrentUser, ip: string) {
    const b = await this.db.booking.findFirst({ where: { id: bookingId, guestId: user.id } });
    if (!b) throw new NotFoundException('Không tìm thấy đơn');
    if (b.status !== 'PENDING_DEPOSIT') throw new ConflictException('Đơn này không còn chờ đặt cọc');
    if (b.holdExpiresAt <= new Date()) throw new ConflictException('Đơn đã quá hạn đặt cọc');
    return this.open({ bookingId }, b.depositAmount, b.code, ip, b.holdExpiresAt);
  }

  async startAd(id: string, user: CurrentUser, ip: string) {
    const ad = await this.db.adOrder.findFirst({ where: { id, hostId: user.id } });
    if (!ad) throw new NotFoundException('Không tìm thấy đơn quảng cáo');
    if (ad.status !== 'PENDING') throw new ConflictException('Đơn quảng cáo này đã thanh toán');
    if (ad.expiresAt <= new Date()) throw new ConflictException('Đơn đã quá hạn thanh toán, hãy chọn lại gói');
    return this.open({ adOrderId: id }, ad.price, ad.code, ip, ad.expiresAt);
  }

  /**
   * Ghi nhận kết quả từ cổng thanh toán. Chỉ gọi sau khi đã kiểm tra chữ ký của cổng.
   * Gọi lại nhiều lần với cùng mã vẫn chỉ có tác dụng một lần.
   */
  settle(providerRef: string, success: boolean, amount: number, gatewayRef?: string): Promise<Settled> {
    return this.db.$transaction(async (tx) => {
      // Khóa dòng giao dịch: các thông báo trùng tới cùng lúc phải xếp hàng
      const [locked] = await tx.$queryRaw<{ id: string }[]>`SELECT "id" FROM "Payment" WHERE "providerRef" = ${providerRef} FOR UPDATE`;
      if (!locked) throw new NotFoundException('Không tìm thấy giao dịch');
      const p = await tx.payment.findUniqueOrThrow({ where: { id: locked.id } });
      if (p.amount !== amount) throw new BadRequestException('Số tiền không khớp');
      const { bookingId, adOrderId } = p;
      // Báo thất bại rồi mới báo thành công thì vẫn nhận, vì tiền đã vào
      if (p.status !== 'PENDING' && !(p.status === 'FAILED' && success)) return { outcome: 'already', bookingId, adOrderId };
      const accepted = success && (adOrderId ? await this.ads.activate(tx, adOrderId) : await this.acceptDeposit(tx, bookingId!, amount));
      const status = !success ? 'FAILED' : accepted ? 'SUCCEEDED' : 'NEEDS_REFUND';
      await tx.payment.update({ where: { id: p.id }, data: { status, gatewayRef, settledAt: new Date() } });
      return { outcome: !success ? 'failed' : accepted ? 'paid' : 'needs_refund', bookingId, adOrderId };
    });
  }

  private async acceptDeposit(tx: Prisma.TransactionClient, id: string, amount: number) {
    if (await this.bookings.move(tx, id, 'PENDING_DEPOSIT', 'DEPOSIT_PAID', null, 'Đã nhận tiền cọc')) return true;
    // Đơn đã có một giao dịch cọc thành công: đây là khoản trả thừa
    if (await tx.payment.count({ where: { bookingId: id, kind: 'DEPOSIT', status: 'SUCCEEDED' } })) return false;
    // Tiền tới sau khi đơn đã hết hạn hoặc bị hủy: phải hoàn lại đủ
    for (const from of ['EXPIRED', 'CANCELLED'] as const) {
      if (await this.bookings.move(tx, id, from, 'REFUND_PENDING', null, 'Nhận cọc sau khi đơn đã đóng, cần hoàn tiền', amount)) return true;
    }
    return false;
  }

  /** Thông báo máy chủ gọi máy chủ của VNPay. Mã trả lời theo tài liệu, VNPay gọi lại khi nhận mã khác 00 và 02. */
  async vnpayIpn(query: Params) {
    if (!(this.provider instanceof VnpayProvider)) throw new NotFoundException();
    const r = this.provider.read(query);
    if (!r) {
      this.log.warn('VNPay IPN sai chữ ký');
      return { RspCode: '97', Message: 'Invalid signature' };
    }
    try {
      if (!(await this.db.payment.count({ where: { providerRef: r.providerRef, provider: 'vnpay' } }))) return { RspCode: '01', Message: 'Order not found' };
      const { outcome } = await this.settle(r.providerRef, r.success, r.amount, r.gatewayRef);
      return outcome === 'already' ? { RspCode: '02', Message: 'Order already confirmed' } : { RspCode: '00', Message: 'Confirm Success' };
    } catch (e) {
      if (e instanceof BadRequestException) {
        this.log.warn(`VNPay báo sai số tiền cho giao dịch ${r.providerRef}`);
        return { RspCode: '04', Message: 'invalid amount' };
      }
      this.log.error('Không ghi nhận được thông báo VNPay', e);
      return { RspCode: '99', Message: 'Unknow error' };
    }
  }

  /**
   * Trang kết quả sau khi khách quay về. Bình thường chỉ đọc trạng thái do IPN ghi.
   * Khi chạy thử trên máy, VNPay không gọi được IPN vào localhost nên dùng luôn dữ liệu đã kiểm tra chữ ký này; production không bao giờ làm vậy.
   */
  async vnpayReturn(query: Params) {
    if (!(this.provider instanceof VnpayProvider)) throw new NotFoundException();
    const r = this.provider.read(query);
    if (!r) throw new BadRequestException('Dữ liệu thanh toán không hợp lệ');
    if (!env.production) await this.settle(r.providerRef, r.success, r.amount, r.gatewayRef);
    const p = await this.db.payment.findUnique({ where: { providerRef: r.providerRef }, select: { status: true, bookingId: true, adOrderId: true } });
    if (!p) throw new NotFoundException('Không tìm thấy giao dịch');
    return p;
  }

  async mock(ref: string, user: CurrentUser) {
    const p = await this.db.payment.findFirst({
      where: { providerRef: ref, provider: 'mock', OR: [{ booking: { guestId: user.id } }, { adOrder: { hostId: user.id } }] },
      include: { booking: { select: { code: true } }, adOrder: { select: { code: true } } },
    });
    if (!p || this.provider.name !== 'mock') throw new NotFoundException('Không tìm thấy giao dịch');
    return { amount: p.amount, status: p.status, bookingId: p.bookingId, adOrderId: p.adOrderId, code: (p.booking ?? p.adOrder)!.code };
  }

  /** Sổ giao dịch của tháng, theo ngày tiền được ghi nhận. */
  async ledger(month: string) {
    const where = { settledAt: monthRange(month), status: { in: ['SUCCEEDED', 'NEEDS_REFUND'] } } satisfies Prisma.PaymentWhereInput;
    const [groups, rows, waiting] = await Promise.all([
      this.db.payment.groupBy({ by: ['kind'], where, _sum: { amount: true }, _count: true }),
      this.db.payment.findMany({ where, orderBy: { settledAt: 'desc' }, take: 200, include: { booking: { select: { id: true, code: true } }, adOrder: { select: { code: true } } } }),
      this.db.payment.findMany({ where: { status: 'NEEDS_REFUND' }, select: { id: true } }),
    ]);
    const returned = new Set((await this.db.payment.findMany({ where: { providerRef: { in: waiting.map((w) => `refund-pay-${w.id}`) } }, select: { providerRef: true } })).map((r) => r.providerRef));
    const total = (kind: string) => groups.find((g) => g.kind === kind)?._sum.amount ?? 0;
    return {
      month, totals: { deposits: total('DEPOSIT'), ads: total('AD'), refunds: total('REFUND'), net: total('DEPOSIT') + total('AD') - total('REFUND') },
      rows: rows.map((p) => ({ id: p.id, kind: p.kind, amount: p.amount, provider: p.provider, gatewayRef: p.gatewayRef, settledAt: p.settledAt, bookingId: p.bookingId, code: (p.booking ?? p.adOrder)!.code, needsRefund: p.status === 'NEEDS_REFUND' && !returned.has(`refund-pay-${p.id}`), extra: p.status === 'NEEDS_REFUND' })),
    };
  }

  /** Ghi sổ việc hoàn một khoản trả thừa. Mã duy nhất chặn hoàn hai lần. */
  async refundExtra(adminId: string, id: string) {
    const p = await this.db.payment.findFirst({ where: { id, status: 'NEEDS_REFUND' } });
    if (!p) throw new NotFoundException('Không tìm thấy khoản cần hoàn');
    try {
      await this.db.$transaction(async (tx) => {
        await tx.payment.create({ data: { bookingId: p.bookingId, adOrderId: p.adOrderId, kind: 'REFUND', amount: p.amount, status: 'SUCCEEDED', provider: 'manual', providerRef: `refund-pay-${id}`, settledAt: new Date() } });
        await audit(tx, adminId, 'payment.refunded', p.providerRef, { amount: p.amount });
      });
    } catch (e) {
      if (isDuplicate(e)) throw new ConflictException('Khoản này đã được hoàn');
      throw e;
    }
    return { amount: p.amount };
  }

  logs() { return this.db.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 200, include: { actor: { select: { fullName: true } } } }); }
}

@Controller()
export class PaymentsController {
  constructor(private payments: PaymentsService) {}

  @Post('bookings/:id/deposit') @HttpCode(200)
  deposit(@Param('id', IdPipe) id: string, @User() user: CurrentUser, @Req() req: Request) { return this.payments.startDeposit(id, user, req.ip ?? '127.0.0.1'); }

  @Roles('HOST') @Post('host/ads/:id/pay') @HttpCode(200)
  ad(@Param('id', IdPipe) id: string, @User() user: CurrentUser, @Req() req: Request) { return this.payments.startAd(id, user, req.ip ?? '127.0.0.1'); }

  @Public() @SkipThrottle() @Get('payments/vnpay/ipn')
  ipn(@Query() query: Params) { return this.payments.vnpayIpn(query); }

  @Public() @Get('payments/vnpay/return')
  back(@Query() query: Params) { return this.payments.vnpayReturn(query); }

  @Get('payments/mock/:ref')
  mock(@Param('ref') ref: string, @User() user: CurrentUser) { return this.payments.mock(ref, user); }

  @Post('payments/mock/:ref') @HttpCode(200)
  async finish(@Param('ref') ref: string, @User() user: CurrentUser, @Body() dto: MockResultDto) {
    const { amount } = await this.payments.mock(ref, user);
    return this.payments.settle(ref, dto.success, amount);
  }

  @Roles('ADMIN') @Get('admin/payments')
  ledger(@Query('month') month?: string) { return this.payments.ledger(month ?? formatDate(today()).slice(0, 7)); }

  @Roles('ADMIN') @Post('admin/payments/:id/refunded') @HttpCode(200)
  refunded(@Param('id', IdPipe) id: string, @User() user: CurrentUser) { return this.payments.refundExtra(user.id, id); }

  @Roles('ADMIN') @Get('admin/logs')
  logs() { return this.payments.logs(); }
}

@Module({ imports: [BookingsModule, AdsModule], controllers: [PaymentsController], providers: [PaymentsService, { provide: PaymentProvider, useFactory: createProvider }], exports: [PaymentsService] })
export class PaymentsModule {}
