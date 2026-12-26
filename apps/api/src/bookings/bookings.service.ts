import { BadRequestException, ConflictException, ForbiddenException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { randomInt } from 'node:crypto';
import type { CurrentUser } from '../auth/auth.guard.js';
import { audit } from '../common/audit.js';
import { commissionOf, commissionView, currentBps } from '../common/commission.js';
import { daysBetween, formatDate, parseStay, today } from '../common/dates.js';
import { isOverlap } from '../common/db-errors.js';
import { lockHome, QUEUE } from '../common/lock-home.js';
import { env } from '../common/env.js';
import { quote } from '../common/pricing.js';
import { PrismaService, type Tx } from '../common/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { BookingStatus } from '../generated/prisma/enums.js';
import { type Action, type Actor, allowedActions, refundFor, STEPS } from './state-machine.js';

const include = {
  property: { select: { id: true, title: true, city: true, address: true, hostId: true, host: { select: { fullName: true, phone: true } }, media: { where: { kind: 'IMAGE' }, orderBy: { sort: 'asc' }, take: 1, select: { url: true } } } },
  guest: { select: { id: true, fullName: true, phone: true } },
  events: { orderBy: { createdAt: 'asc' }, select: { from: true, to: true, reason: true, createdAt: true, actorId: true } },
  payments: { orderBy: { createdAt: 'asc' }, select: { id: true, kind: true, amount: true, status: true, createdAt: true, settledAt: true, provider: true, gatewayRef: true } },
  review: { select: { id: true, rating: true, comment: true } },
} satisfies Prisma.BookingInclude;
type BookingRow = Prisma.BookingGetPayload<{ include: typeof include }>;

/** Mã đơn dễ đọc, bỏ các ký tự hay nhầm như 0/O và 1/I. */
const newCode = () => 'HS' + Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('');

@Injectable()
export class BookingsService {
  private log = new Logger(BookingsService.name);
  constructor(private db: PrismaService) {}

  async create(user: CurrentUser, dto: { propertyId: string; checkIn: string; checkOut: string; guests: number; note?: string }) {
    const { from, to, nights } = parseStay(dto.checkIn, dto.checkOut);
    const property = await this.db.property.findFirst({ where: { id: dto.propertyId, status: 'APPROVED' } });
    if (!property) throw new NotFoundException('Không tìm thấy căn này');
    if (property.hostId === user.id) throw new BadRequestException('Bạn không thể đặt căn của chính mình');
    if (dto.guests > property.maxGuests) throw new BadRequestException(`Căn này nhận tối đa ${property.maxGuests} khách`);
    const { nightlyPrice: _, ...price } = quote(property, from, nights);

    await this.expireHolds(property.id);
    try {
      const commissionBps = await currentBps(this.db, property.hostId);
      const { id } = await this.db.$transaction(async (tx) => {
        // Căn có thể vừa bị ẩn hoặc xóa trong lúc đợi tới lượt
        if (!(await lockHome(tx, property.id)) || !(await tx.property.count({ where: { id: property.id, status: 'APPROVED' } }))) throw new NotFoundException('Căn này vừa ngừng nhận khách');
        return tx.booking.create({ data: {
          code: newCode(), propertyId: property.id, guestId: user.id, checkIn: from, checkOut: to, guests: dto.guests, note: dto.note ?? '', ...price,
          commissionBps,
          holdExpiresAt: new Date(Date.now() + env.holdMinutes * 60_000),
          // Ràng buộc EXCLUDE trên Occupancy quyết định ai đặt được khi nhiều người đặt cùng lúc
          occupancy: { create: { propertyId: property.id, startDate: from, endDate: to } },
          events: { create: { to: 'PENDING_DEPOSIT', actorId: user.id, reason: 'Khách tạo đơn' } },
        } });
      }, QUEUE);
      return this.get(id, user);
    } catch (e) {
      if (isOverlap(e)) throw new ConflictException('Căn này vừa có người đặt trong khoảng ngày bạn chọn');
      throw e;
    }
  }

  async list(user: CurrentUser, scope: 'mine' | 'host' | 'all') {
    const where = scope === 'all' ? {} : scope === 'host' ? { property: { hostId: user.id } } : { guestId: user.id };
    const rows = await this.db.booking.findMany({ where, include, orderBy: { createdAt: 'desc' }, take: scope === 'all' ? 500 : 100 });
    return rows.map((b) => this.view(b, user));
  }

  async get(id: string, user: CurrentUser) {
    const b = await this.db.booking.findUnique({ where: { id }, include });
    if (!b) throw new NotFoundException('Không tìm thấy đơn');
    return this.view(b, user);
  }

  async act(id: string, user: CurrentUser, action: Action, reason: string) {
    const b = await this.db.booking.findUnique({ where: { id }, include });
    if (!b) throw new NotFoundException('Không tìm thấy đơn');
    const actor = this.actorOf(b, user);
    if (!STEPS[action].actors.includes(actor)) throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này');
    if (!STEPS[action].from.includes(b.status)) throw new ConflictException('Trạng thái đơn không cho phép thao tác này');
    if (action === 'check_in' && today() < b.checkIn) throw new BadRequestException('Chưa tới ngày nhận phòng');

    await this.db.$transaction(async (tx) => {
      let to = STEPS[action].to;
      let refundAmount: number | undefined;
      if (action === 'cancel') {
        const paid = b.status === 'PENDING_DEPOSIT' ? 0 : b.depositAmount;
        refundAmount = refundFor(paid, actor, daysBetween(today(), b.checkIn));
        if (refundAmount > 0) to = 'REFUND_PENDING';
      }
      if (action === 'mark_refunded') {
        await tx.payment.create({ data: { bookingId: id, kind: 'REFUND', amount: b.refundAmount, status: 'SUCCEEDED', provider: 'manual', providerRef: `refund-${id}`, settledAt: new Date() } });
        await audit(tx, user.id, 'booking.refunded', b.code, { amount: b.refundAmount });
      }
      if (!(await this.move(tx, id, b.status, to, user.id, reason, refundAmount))) throw new ConflictException('Đơn vừa được cập nhật, hãy tải lại trang');
      // Khách hủy muộn: phần cọc không hoàn là doanh thu, web thu hoa hồng trên đúng phần đó
      const kept = action === 'cancel' && b.status !== 'PENDING_DEPOSIT' ? b.depositAmount - (refundAmount ?? 0) : 0;
      if (kept > 0) await tx.booking.update({ where: { id }, data: { keptAmount: kept, commissionAmount: commissionOf(kept, b.commissionBps), earnedAt: new Date() } });
    });
    return this.get(id, user);
  }

  /**
   * Chuyển trạng thái có điều kiện trên trạng thái cũ, nên hai thao tác đồng thời chỉ một thao tác thành công.
   * Đơn kết thúc sớm thì trả lại lịch trống trong cùng giao dịch.
   */
  async move(tx: Tx, id: string, from: BookingStatus, to: BookingStatus, actorId: string | null, reason: string, refundAmount?: number) {
    const { count } = await tx.booking.updateMany({ where: { id, status: from }, data: { status: to, ...(refundAmount !== undefined && { refundAmount }) } });
    if (!count) return false;
    await tx.bookingEvent.create({ data: { bookingId: id, from, to, actorId, reason } });
    if (to === 'COMPLETED') {
      const b = await tx.booking.findUniqueOrThrow({ where: { id }, select: { subtotal: true, depositAmount: true, commissionBps: true } });
      await tx.booking.update({ where: { id }, data: { keptAmount: b.depositAmount, commissionAmount: commissionOf(b.subtotal, b.commissionBps), earnedAt: new Date() } });
    }
    if (to === 'CANCELLED' || to === 'EXPIRED' || to === 'REFUND_PENDING') await tx.occupancy.deleteMany({ where: { bookingId: id } });
    return true;
  }

  /** Hủy các đơn quá hạn đặt cọc để trả lại lịch. */
  async expireHolds(propertyId?: string) {
    const stale = await this.db.booking.findMany({ where: { status: 'PENDING_DEPOSIT', holdExpiresAt: { lte: new Date() }, propertyId }, select: { id: true } });
    for (const { id } of stale) await this.db.$transaction((tx) => this.move(tx, id, 'PENDING_DEPOSIT', 'EXPIRED', null, 'Quá hạn đặt cọc'));
    return stale.length;
  }

  async completeFinished() {
    const done = await this.db.booking.findMany({ where: { status: 'CHECKED_IN', checkOut: { lt: today() } }, select: { id: true } });
    for (const { id } of done) await this.db.$transaction((tx) => this.move(tx, id, 'CHECKED_IN', 'COMPLETED', null, 'Đã qua ngày trả phòng'));
    return done.length;
  }

  @Cron(CronExpression.EVERY_MINUTE)
  async sweep() {
    try {
      await this.expireHolds();
      await this.completeFinished();
    } catch (e) {
      this.log.error('Không quét được đơn quá hạn', e);
    }
  }

  /** Vai trò của người dùng đối với đúng đơn này. Người ngoài nhận 404 để không lộ đơn tồn tại. */
  private actorOf(b: BookingRow, user: CurrentUser): Actor {
    if (b.guestId === user.id) return 'GUEST';
    if (b.property.hostId === user.id) return 'HOST';
    if (user.role === 'ADMIN') return 'ADMIN';
    throw new NotFoundException('Không tìm thấy đơn');
  }

  private view(b: BookingRow, user: CurrentUser) {
    const actor = this.actorOf(b, user);
    // Khách không thấy hoa hồng: tách mọi cột liên quan ra khỏi đơn trước khi trả về
    const { commissionBps, commissionAmount, keptAmount, earnedAt, settlementId, ...rest } = b;
    const commission = actor === 'GUEST' ? undefined : commissionView({ status: b.status, total: b.total, subtotal: b.subtotal, commissionBps, commissionAmount, keptAmount, earnedAt, settlementId });
    const actions = allowedActions(b.status, actor);
    const { media, ...property } = b.property;
    return {
      ...rest, ...(commission && { commission }), checkIn: formatDate(b.checkIn), checkOut: formatDate(b.checkOut), viewer: actor, actions,
      property: { ...property, cover: media[0]?.url ?? null },
      // Ai làm bước đó, chỉ nêu vai trò
      events: b.events.map(({ actorId, ...e }) => ({ ...e, by: actorId === null ? 'SYSTEM' : actorId === b.guestId ? 'GUEST' : actorId === b.property.hostId ? 'HOST' : 'ADMIN' })),
      // Mã giao dịch và cổng thanh toán chỉ dành cho quản trị viên tra soát
      payments: b.payments.map(({ provider, gatewayRef, ...p }) => (actor === 'ADMIN' ? { ...p, provider, gatewayRef } : p)),
      // Số tiền được hoàn nếu hủy ngay bây giờ, để hỏi lại trước khi hủy
      ...(actions.includes('cancel') && { cancelRefund: refundFor(b.status === 'PENDING_DEPOSIT' ? 0 : b.depositAmount, actor, daysBetween(today(), b.checkIn)) }),
    };
  }
}
