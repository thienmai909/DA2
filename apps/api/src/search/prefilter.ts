import type { Prisma } from '../generated/prisma/client.js';
import type { HardCriterion } from '../knowledge/types.js';

const COLUMNS = ['type', 'city', 'bedrooms', 'beds', 'bathrooms', 'maxGuests', 'areaM2'];
const PRISMA_OP: Partial<Record<HardCriterion['op'], string>> = { eq: 'equals', gt: 'gt', gte: 'gte', lt: 'lt', lte: 'lte', in: 'in' };

/**
 * Chuyển những tiêu chí so được trực tiếp với cột trong CSDL thành điều kiện WHERE.
 * Đây chỉ là bước tăng tốc: tiêu chí nào không chuyển được (giá theo ngày, khoảng cách)
 * vẫn được kiểm tra đầy đủ sau khi đọc dữ liệu.
 */
export function prefilter(criteria: HardCriterion[]): Prisma.PropertyWhereInput[] {
  return criteria.flatMap(({ field, op, value }): Prisma.PropertyWhereInput[] => {
    if (field === 'amenities' && op === 'includes') return [value].flat().map((code) => ({ amenities: { some: { amenityCode: String(code) } } }));
    const prismaOp = PRISMA_OP[op];
    return COLUMNS.includes(field) && prismaOp ? [{ [field]: { [prismaOp]: value } }] : [];
  });
}
