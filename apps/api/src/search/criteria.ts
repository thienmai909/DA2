// NƠI DUY NHẤT khai báo tiêu chí tìm kiếm.
// Thêm, bớt hay sửa một mục ở đây thì API tự kiểm tra đầu vào, CSDL tự lọc,
// hệ luật nhận thêm sự kiện cùng tên và biểu mẫu trên web tự đổi theo.
import { MAX_NIGHTS } from '../common/dates.js';
import type { Domain } from '../knowledge/lint.js';
import type { Facts, FactValue, HardCriterion, Operator, PropertyField } from '../knowledge/types.js';

export interface Option {
  value: string;
  label: string;
}
interface Base {
  /** Tên trên API, đồng thời là tên sự kiện dùng trong luật */
  key: string;
  label: string;
  section: string;
  /** Có filter: căn không đạt bị loại. Không có filter: chỉ cung cấp sự kiện cho hệ luật. */
  filter?: { field: PropertyField; op: Operator; because: string };
  /** Chỉ dùng được khi khách đã chọn điểm trung tâm */
  needsCenter?: boolean;
}
export type CriterionDef = Base &
  (
    | { kind: 'number'; min: number; max: number; step: number }
    | { kind: 'select' | 'multi'; /** Danh sách cố định, hoặc lấy từ CSDL */ options: Option[] | 'cities' | 'amenities' }
  );

const TRIP = 'Chuyến đi của bạn';
const FILTER = 'Bộ lọc';

export const CRITERIA: CriterionDef[] = [
  { key: 'groupType', label: 'Đi cùng', section: TRIP, kind: 'select', options: [{ value: 'family', label: 'Gia đình' }, { value: 'friends', label: 'Bạn bè' }, { value: 'couple', label: 'Cặp đôi' }, { value: 'company', label: 'Công ty' }] },
  { key: 'purpose', label: 'Mục đích', section: TRIP, kind: 'select', options: [{ value: 'relax', label: 'Nghỉ dưỡng' }, { value: 'party', label: 'Tiệc tùng' }, { value: 'work', label: 'Làm việc' }, { value: 'explore', label: 'Khám phá' }] },
  { key: 'guests', label: 'Tổng số khách', section: TRIP, kind: 'number', min: 1, max: 60, step: 1, filter: { field: 'maxGuests', op: 'gte', because: 'Đủ chỗ cho cả nhóm' } },
  { key: 'children', label: 'Trong đó trẻ em', section: TRIP, kind: 'number', min: 0, max: 60, step: 1 },
  { key: 'elderly', label: 'Người lớn tuổi', section: TRIP, kind: 'number', min: 0, max: 60, step: 1 },

  { key: 'city', label: 'Thành phố', section: FILTER, kind: 'select', options: 'cities', filter: { field: 'city', op: 'eq', because: 'Đúng thành phố bạn chọn' } },
  { key: 'propertyType', label: 'Loại nhà', section: FILTER, kind: 'select', options: [{ value: 'HOMESTAY', label: 'Homestay' }, { value: 'VILLA', label: 'Villa' }], filter: { field: 'type', op: 'eq', because: 'Đúng loại nhà bạn chọn' } },
  { key: 'minPrice', label: 'Giá từ (₫/đêm)', section: FILTER, kind: 'number', min: 0, max: 30_000_000, step: 50_000, filter: { field: 'nightlyPrice', op: 'gte', because: 'Giá từ mức bạn chọn' } },
  { key: 'maxPrice', label: 'Giá đến (₫/đêm)', section: FILTER, kind: 'number', min: 0, max: 30_000_000, step: 50_000, filter: { field: 'nightlyPrice', op: 'lte', because: 'Giá trong ngân sách' } },
  { key: 'minBedrooms', label: 'Phòng ngủ từ', section: FILTER, kind: 'number', min: 1, max: 30, step: 1, filter: { field: 'bedrooms', op: 'gte', because: 'Đủ số phòng ngủ bạn chọn' } },
  { key: 'radiusKm', label: 'Cách tối đa (km)', section: FILTER, kind: 'number', min: 0.5, max: 500, step: 0.5, needsCenter: true, filter: { field: 'distanceKm', op: 'lte', because: 'Trong khoảng cách bạn chọn' } },
  { key: 'amenities', label: 'Tiện ích bắt buộc', section: 'Tiện ích bắt buộc', kind: 'multi', options: 'amenities', filter: { field: 'amenities', op: 'includes', because: 'Có đủ tiện ích bạn chọn' } },
];

/** Ràng buộc giữa nhiều tiêu chí. Thiếu một trong các tiêu chí thì bỏ qua. */
const CHECKS: ((v: Facts) => string | false)[] = [
  ({ minPrice, maxPrice }) => typeof minPrice === 'number' && typeof maxPrice === 'number' && minPrice > maxPrice && 'Giá thấp nhất đang lớn hơn giá cao nhất',
  ({ guests, children, elderly }) => typeof guests === 'number' && Number(children ?? 0) + Number(elderly ?? 0) > guests && 'Số trẻ em và người lớn tuổi vượt quá tổng số khách',
];

/** Điểm trung tâm để tính khoảng cách, tọa độ gần đúng. */
export const PLACES = [
  { key: 'dalat', label: 'Hồ Xuân Hương, Đà Lạt', latitude: 11.942, longitude: 108.445 },
  { key: 'vungtau', label: 'Bãi Sau, Vũng Tàu', latitude: 10.339, longitude: 107.093 },
  { key: 'danang', label: 'Cầu Rồng, Đà Nẵng', latitude: 16.061, longitude: 108.227 },
  { key: 'sapa', label: 'Nhà thờ đá Sa Pa', latitude: 22.335, longitude: 103.842 },
];

export const SORTS = { match: 'Phù hợp nhất', price: 'Giá thấp nhất', distance: 'Gần nhất', rating: 'Đánh giá cao nhất' } as const;
export type Sort = keyof typeof SORTS;

/** Sự kiện hệ thống tự tính từ ngày nhận và trả phòng. */
export const STAY_FACTS = { nights: 'number', month: 'number', includesWeekend: 'boolean' } as const;

/** Miền giá trị của từng sự kiện đầu vào, để soát luật nhắc tới giá trị khách không bao giờ nhập được. */
export const factDomains = (cities: string[], amenityCodes: string[] = []): Record<string, Domain> => ({
  ...Object.fromEntries(CRITERIA.map((c) => [c.key, c.kind === 'number' ? { min: c.min, max: c.max } : Array.isArray(c.options) ? { values: c.options.map((o) => o.value) } : c.options === 'cities' && cities.length ? { values: cities } : c.options === 'amenities' && amenityCodes.length ? { values: amenityCodes } : null])),
  nights: { min: 1, max: MAX_NIGHTS }, month: { min: 1, max: 12 }, includesWeekend: { boolean: true },
});

/** Tên tiếng Việt của sự kiện do luật suy ra. Sự kiện không có ở đây thì trang quản trị hiện tên luật tạo ra nó. */
export const DERIVED_LABELS: Record<string, string> = {
  hasChildren: 'Có trẻ em', hasElderly: 'Có người lớn tuổi', largeGroup: 'Nhóm đông', longStay: 'Ở dài ngày', season: 'Mùa', multiGeneration: 'Nhiều thế hệ',
  needSafety: 'Cần an toàn cho gia đình', needSharedSpace: 'Cần không gian chung', needKitchen: 'Cần bếp', idealBedrooms: 'Số phòng ngủ lý tưởng', nights: 'Số đêm', month: 'Tháng nhận phòng', includesWeekend: 'Có đêm cuối tuần',
};

const isText = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 60;

function checkOne(def: CriterionDef, value: unknown): string | null {
  if (def.kind === 'number') {
    if (typeof value !== 'number' || !Number.isFinite(value) || (Number.isInteger(def.step) && !Number.isInteger(value))) return `${def.label}: giá trị phải là số hợp lệ`;
    return value < def.min || value > def.max ? `${def.label}: chỉ nhận từ ${def.min} đến ${def.max}` : null;
  }
  const fixed = Array.isArray(def.options) ? def.options.map((o) => o.value) : null;
  const valid = (v: unknown) => isText(v) && (!fixed || fixed.includes(v));
  if (def.kind === 'select') return valid(value) ? null : `${def.label}: lựa chọn không hợp lệ`;
  return Array.isArray(value) && value.length <= 30 && value.every(valid) ? null : `${def.label}: danh sách không hợp lệ`;
}

/** Kiểm tra đầu vào theo danh mục, trả về sự kiện cho hệ luật và tiêu chí loại căn. */
export function parseCriteria(input: Record<string, unknown>, hasCenter: boolean, defs: CriterionDef[] = CRITERIA) {
  const errors: string[] = [];
  const facts: Facts = {};
  const chosen: HardCriterion[] = [];
  for (const key of Object.keys(input)) if (!defs.some((d) => d.key === key)) errors.push(`Tiêu chí không tồn tại: ${key.slice(0, 40)}`);
  for (const def of defs) {
    if (!Object.hasOwn(input, def.key)) continue;
    const raw = input[def.key];
    const error = checkOne(def, raw);
    if (error) { errors.push(error); continue; }
    if (Array.isArray(raw) && raw.length === 0) continue;
    if (def.needsCenter && !hasCenter) errors.push(`${def.label}: cần chọn điểm trung tâm trước`);
    const value = raw as FactValue;
    facts[def.key] = value;
    if (def.filter) chosen.push({ ...def.filter, value, source: 'USER' });
  }
  for (const check of CHECKS) { const error = check(facts); if (error) errors.push(error); }
  return { facts, chosen, errors };
}
