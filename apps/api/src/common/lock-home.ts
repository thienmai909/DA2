import type { Tx } from './prisma.service.js';

/**
 * Giữ căn nhà cho tới hết giao dịch, để các đơn đặt, lần khóa lịch và lần xóa của cùng một căn xếp hàng lần lượt.
 * Thiếu bước này, nhiều người đặt trùng ngày cùng lúc có thể chờ chéo nhau trong ràng buộc EXCLUDE và nhận lỗi máy chủ thay vì "vừa có người đặt".
 * Trả về false khi căn không còn.
 */
export const lockHome = async (tx: Tx, id: string) => (await tx.$queryRaw<unknown[]>`SELECT 1 FROM "Property" WHERE "id" = ${id} FOR NO KEY UPDATE`).length > 0;
/** Lúc đông người, đợi tới lượt tối đa 10 giây */
export const QUEUE = { maxWait: 10_000, timeout: 15_000 };
