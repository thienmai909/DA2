import type { BookingStatus } from '../generated/prisma/enums.js';
import type { Tx } from './prisma.service.js';

// Tỷ lệ lưu bằng số nguyên phần vạn để không sai số thập phân: 1000 là 10%.
export const RATE_KEY = 'commissionBps';
export const DEFAULT_BPS = 1000;
export const MAX_PERCENT = 50;
export const toBps = (percent: number) => Math.round(percent * 100);
export const toPercent = (bps: number) => bps / 100;

/**
 * Hoa hồng làm tròn tới đồng. Đơn hoàn thành tính trên tiền phòng, không tính phí dọn dẹp.
 * Đơn khách hủy muộn tính trên phần cọc không phải hoàn.
 */
export const commissionOf = (base: number, bps: number) => Math.round((base * bps) / 10_000);

export async function defaultBps(db: Pick<Tx, 'setting'>) {
  return (await db.setting.findUnique({ where: { key: RATE_KEY } }))?.value ?? DEFAULT_BPS;
}
/** Tỷ lệ đang áp dụng cho một chủ nhà: tỷ lệ riêng nếu có, không thì tỷ lệ chung. */
export async function currentBps(db: Pick<Tx, 'setting' | 'user'>, hostId: string) {
  return (await db.user.findUnique({ where: { id: hostId }, select: { commissionBps: true } }))?.commissionBps ?? (await defaultBps(db));
}

interface Money { status: BookingStatus; total: number; subtotal: number; commissionBps: number; commissionAmount: number; keptAmount: number; earnedAt: Date | null; settlementId: string | null }

/** Doanh thu của chủ nhà: đơn hoàn thành là tổng tiền, đơn hủy muộn là phần cọc giữ lại. */
export const revenueOf = (b: Pick<Money, 'status' | 'total' | 'keptAmount'>) => (b.status === 'COMPLETED' ? b.total : b.keptAmount);

/** Hoa hồng của một đơn cho chủ nhà và admin xem. Đơn chưa xong là số dự kiến; đơn đã đóng mà không có doanh thu thì không có gì. */
export function commissionView(b: Money) {
  const percent = toPercent(b.commissionBps);
  if (b.earnedAt) return { percent, amount: b.commissionAmount, net: revenueOf(b) - b.commissionAmount, estimated: false, settled: b.settlementId !== null };
  if (!['PENDING_DEPOSIT', 'DEPOSIT_PAID', 'CONFIRMED', 'CHECKED_IN'].includes(b.status)) return undefined;
  const amount = commissionOf(b.subtotal, b.commissionBps);
  return { percent, amount, net: b.total - amount, estimated: true, settled: false };
}
