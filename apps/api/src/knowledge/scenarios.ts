import { infer } from './engine.js';
import { rank } from './scoring.js';
import type { Candidate, Facts, HardCriterion, Rule } from './types.js';

/**
 * Bộ tình huống chuẩn. Các căn dưới đây chỉ nằm trong mã, không lấy từ CSDL,
 * nên kết quả chỉ phụ thuộc vào bộ luật và chạy lại được trước, sau khi thêm dữ liệu thật.
 */
const base = { type: 'HOMESTAY', city: 'Đà Lạt', bedrooms: 3, beds: 4, bathrooms: 2, maxGuests: 8, areaM2: 120, nightlyPrice: 1_500_000 } satisfies Candidate;
const HOMES: { id: string; candidate: Candidate }[] = [
  { id: 'gia-dinh', candidate: { ...base, type: 'VILLA', bedrooms: 5, maxGuests: 12, nightlyPrice: 3_000_000, ratingAvg: 4.8, ratingCount: 10, amenities: ['fence', 'kids_area', 'ground_floor_room', 'kitchen', 'washer', 'wifi', 'parking'] } },
  { id: 'tiec', candidate: { ...base, type: 'VILLA', bedrooms: 6, maxGuests: 20, nightlyPrice: 5_000_000, ratingAvg: 4.6, ratingCount: 8, amenities: ['pool', 'bbq', 'garden', 'karaoke', 'parking', 'wifi', 'air_conditioner'] } },
  { id: 'hai-nguoi', candidate: { ...base, bedrooms: 1, beds: 1, maxGuests: 2, nightlyPrice: 700_000, ratingAvg: 4.7, ratingCount: 20, amenities: ['garden', 'mountain_view', 'wifi'] } },
  { id: 'lam-viec', candidate: { ...base, bedrooms: 2, maxGuests: 4, nightlyPrice: 1_000_000, ratingAvg: 4.5, ratingCount: 6, amenities: ['wifi', 'workspace', 'kitchen', 'washer', 'air_conditioner'] } },
  { id: 'khong-wifi', candidate: { ...base, bedrooms: 2, maxGuests: 4, nightlyPrice: 500_000, ratingAvg: 5, ratingCount: 30, amenities: ['workspace'] } },
  { id: 'chat-phong', candidate: { ...base, bedrooms: 1, maxGuests: 12, nightlyPrice: 900_000, ratingAvg: 4.9, ratingCount: 3, amenities: ['bbq', 'karaoke', 'parking'] } },
  { id: 'thieu-tin', candidate: { ...base, bedrooms: 5, maxGuests: 12, amenities: [] } },
];

export interface Scenario {
  code: string;
  name: string;
  facts: Facts;
  chosen?: HardCriterion[];
  expect: { facts?: Facts; first?: string; excluded?: string[]; relaxed?: boolean; empty?: boolean };
}
const user = (field: HardCriterion['field'], op: HardCriterion['op'], value: HardCriterion['value']): HardCriterion => ({ field, op, value, because: 'Khách chọn', source: 'USER' });

export const SCENARIOS: Scenario[] = [
  { code: 'T01', name: 'Gia đình ba thế hệ, 8 người, có trẻ em và ông bà', facts: { groupType: 'family', guests: 8, children: 2, elderly: 2 }, expect: { facts: { hasChildren: true, hasElderly: true, multiGeneration: true, needSafety: true, needKitchen: true, idealBedrooms: 4 }, first: 'gia-dinh', excluded: ['hai-nguoi', 'chat-phong'] } },
  { code: 'T02', name: 'Nhóm bạn 12 người đi tiệc', facts: { groupType: 'friends', purpose: 'party', guests: 12 }, expect: { facts: { largeGroup: true, needSharedSpace: true, idealBedrooms: 6 }, first: 'tiec', excluded: ['chat-phong', 'lam-viec'] } },
  { code: 'T03', name: 'Cặp đôi nghỉ dưỡng, chưa nhập số khách', facts: { groupType: 'couple', purpose: 'relax' }, expect: { facts: { idealBedrooms: 1 }, first: 'hai-nguoi' } },
  { code: 'T04', name: 'Làm việc từ xa, bắt buộc có wifi', facts: { purpose: 'work', guests: 2 }, expect: { first: 'lam-viec', excluded: ['khong-wifi', 'chat-phong', 'thieu-tin'] } },
  { code: 'T05', name: 'Gia đình ở 6 đêm mùa hè, cần bếp', facts: { groupType: 'family', guests: 4, nights: 6, month: 7 }, expect: { facts: { longStay: true, season: 'hot', needKitchen: true }, first: 'gia-dinh' } },
  { code: 'T06', name: 'Khách giới hạn giá 1 triệu một đêm', facts: { guests: 2, maxPrice: 1_000_000 }, chosen: [user('nightlyPrice', 'lte', 1_000_000)], expect: { excluded: ['gia-dinh', 'tiec', 'thieu-tin'] } },
  { code: 'T07', name: 'Không căn nào có wifi trong lựa chọn của khách, phải nới luật', facts: { purpose: 'work', guests: 2, maxPrice: 600_000 }, chosen: [user('nightlyPrice', 'lte', 600_000)], expect: { relaxed: true, first: 'khong-wifi' } },
  { code: 'T08', name: 'Nhóm 40 người, không căn nào đủ chỗ', facts: { guests: 40 }, chosen: [user('maxGuests', 'gte', 40)], expect: { empty: true } },
  { code: 'T09', name: 'Khách chưa nhập gì', facts: {}, expect: { facts: {}, excluded: [] } },
];

export interface ScenarioResult {
  code: string;
  name: string;
  ok: boolean;
  /** Điểm khác với kết quả mong đợi, viết cho quản trị viên đọc */
  problems: string[];
  fired: string[];
}

const reverse = <T>(a: T[]) => [...a].reverse();

/** Chạy mọi tình huống trên một bộ luật. Không đụng tới CSDL. */
export function runScenarios(rules: Rule[], homes = HOMES): ScenarioResult[] {
  return SCENARIOS.map(({ code, name, facts, chosen = [], expect }) => {
    const problems: string[] = [];
    let fired: string[] = [];
    try {
      const inference = infer(rules, facts);
      fired = inference.trace.map((t) => t.rule);
      const { ranked, relaxed } = rank(homes, chosen, inference);
      const ids = ranked.map((r) => r.item.id);

      // Điều luôn phải đúng với mọi bộ luật
      const again = rank(reverse(homes), chosen, infer(reverse(rules), facts));
      if (again.ranked.map((r) => `${r.item.id}:${r.score}`).join() !== ranked.map((r) => `${r.item.id}:${r.score}`).join()) problems.push('Chạy lại cho thứ tự khác');
      if (ranked.some((r) => r.score !== null && !(r.score >= 0 && r.score <= 100))) problems.push('Có điểm nằm ngoài khoảng 0 đến 100');
      if (Object.entries(facts).some(([k, v]) => inference.facts[k] !== v)) problems.push('Luật đã sửa thông tin khách nhập');

      // Điều mong đợi ở tình huống này
      for (const [k, v] of Object.entries(expect.facts ?? {})) if (inference.facts[k] !== v) problems.push(`Đáng lẽ kết luận ${k} = ${v}, thực tế ${inference.facts[k] === undefined ? 'chưa kết luận' : inference.facts[k]}`);
      if (expect.empty ? ids.length > 0 : ids.length === 0) problems.push(expect.empty ? `Đáng lẽ không có căn nào, thực tế có ${ids.length}` : 'Không còn căn nào');
      if (expect.first && ids[0] !== expect.first) problems.push(`Căn đứng đầu là "${ids[0] ?? 'không có'}", đáng lẽ là "${expect.first}"`);
      for (const id of expect.excluded ?? []) if (ids.includes(id)) problems.push(`Căn "${id}" đáng lẽ bị loại`);
      if (relaxed !== (expect.relaxed ?? false)) problems.push(relaxed ? 'Phải nới luật vì không căn nào đạt' : 'Đáng lẽ phải nới luật');
    } catch (e) {
      problems.push(`Hệ báo lỗi: ${e instanceof Error ? e.message : String(e)}`);
    }
    return { code, name, ok: problems.length === 0, problems, fired };
  });
}
