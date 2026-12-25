/** Tìm mã lỗi trong chuỗi lỗi lồng nhau của Prisma và driver pg. */
function hasCode(e: unknown, code: string, depth = 0): boolean {
  if (typeof e !== 'object' || e === null || depth > 6) return false;
  const o = e as Record<string, unknown>;
  return o.code === code || o.originalCode === code || [o.cause, o.meta, o.driverAdapterError].some((x) => hasCode(x, code, depth + 1));
}

/** Vi phạm ràng buộc EXCLUDE: hai khoảng ngày của cùng một căn giao nhau. */
export const isOverlap = (e: unknown) => hasCode(e, '23P01');
export const isDuplicate = (e: unknown) => hasCode(e, 'P2002') || hasCode(e, '23505');
