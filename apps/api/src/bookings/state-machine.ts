import type { BookingStatus, Role } from '../generated/prisma/enums.js';

export type Actor = Role | 'SYSTEM';
export type Action = 'confirm' | 'cancel' | 'check_in' | 'complete' | 'mark_refunded';

interface Step {
  from: BookingStatus[];
  /** Hủy đơn rẽ sang REFUND_PENDING khi có tiền phải hoàn, xem BookingsService.act */
  to: BookingStatus;
  actors: Actor[];
}

/** Các thao tác do người dùng bấm. Đặt cọc thành công và hết hạn giữ chỗ do hệ thống tự chuyển. */
export const STEPS: Record<Action, Step> = {
  confirm: { from: ['DEPOSIT_PAID'], to: 'CONFIRMED', actors: ['HOST', 'ADMIN'] },
  cancel: { from: ['PENDING_DEPOSIT', 'DEPOSIT_PAID', 'CONFIRMED'], to: 'CANCELLED', actors: ['GUEST', 'HOST', 'ADMIN'] },
  check_in: { from: ['CONFIRMED'], to: 'CHECKED_IN', actors: ['HOST', 'ADMIN'] },
  complete: { from: ['CHECKED_IN'], to: 'COMPLETED', actors: ['HOST', 'ADMIN', 'SYSTEM'] },
  mark_refunded: { from: ['REFUND_PENDING'], to: 'REFUNDED', actors: ['ADMIN'] },
};
export const ACTIONS = Object.keys(STEPS) as Action[];

export const allowedActions = (status: BookingStatus, actor: Actor) => ACTIONS.filter((a) => STEPS[a].from.includes(status) && STEPS[a].actors.includes(actor));

/**
 * Tiền cọc hoàn lại khi hủy. Chủ nhà hoặc admin hủy thì hoàn đủ.
 * Khách hủy: trước 7 ngày hoàn đủ, trước 3 ngày hoàn một nửa, còn lại không hoàn.
 */
export function refundFor(paid: number, by: Actor, daysBeforeCheckIn: number) {
  if (by !== 'GUEST' || daysBeforeCheckIn >= 7) return paid;
  return daysBeforeCheckIn >= 3 ? Math.floor(paid / 2) : 0;
}
