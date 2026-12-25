import type { Rule, RuleVocabulary } from './types';

const FIELD: Record<string, string> = { type: 'loại nhà', city: 'thành phố', bedrooms: 'số phòng ngủ', beds: 'số giường', bathrooms: 'số phòng tắm', maxGuests: 'số khách tối đa', areaM2: 'diện tích', nightlyPrice: 'giá một đêm', pricePerGuest: 'giá mỗi khách', distanceKm: 'khoảng cách', ratingAvg: 'điểm đánh giá', ratingCount: 'số lượt đánh giá', amenities: 'tiện ích' };
const EXTRA: Record<string, string> = { hot: 'nóng', cold: 'lạnh', HOMESTAY: 'Homestay', VILLA: 'Villa' };
/** Tên gọn hơn nhãn trên biểu mẫu, để ghép vào câu */
const FACT: Record<string, string> = { groupType: 'nhóm đi cùng', guests: 'số khách', children: 'số trẻ em', elderly: 'số người lớn tuổi', maxPrice: 'giá cao nhất khách chọn', minPrice: 'giá thấp nhất khách chọn' };
export const low = (s: string) => (s ? s[0]!.toLowerCase() + s.slice(1) : s);

/** Đọc một luật thành câu tiếng Việt, để người không biết lập trình cũng kiểm tra được. */
export function explain(rule: Pick<Rule, 'conditions' | 'actions'>, { labels, values }: RuleVocabulary): { when: string; then: string[] } {
  const fact = (k: string) => FACT[k] ?? low(labels[k] ?? k);
  const one = (v: unknown): string => (typeof v === 'number' ? v.toLocaleString('vi-VN') : typeof v === 'boolean' ? (v ? 'có' : 'không') : low(values[String(v)] ?? EXTRA[String(v)] ?? String(v)));
  const value = (v: unknown): string => {
    if (Array.isArray(v)) return v.map(one).join(', ').replace(/, ([^,]*)$/, ' hoặc $1');
    if (v && typeof v === 'object') { const e = v as { fact: string; multiply?: number; divide?: number; plus?: number; round?: string }; return `${fact(e.fact)}${e.multiply ? ` nhân ${one(e.multiply)}` : ''}${e.divide ? ` chia ${one(e.divide)}` : ''}${e.plus ? ` cộng ${one(e.plus)}` : ''}${e.round ? `, làm tròn ${e.round === 'ceil' ? 'lên' : 'xuống'}` : ''}`; }
    return one(v);
  };
  const compare = (name: string, op: string, v: unknown): string => {
    if (v === true && op === 'eq') return name;
    if (v === false && op === 'eq') return `không ${name}`;
    const t = value(v);
    return ({ eq: `${name} là ${t}`, neq: `${name} khác ${t}`, gt: `${name} trên ${t}`, gte: `${name} từ ${t} trở lên`, lt: `${name} dưới ${t}`, lte: `${name} từ ${t} trở xuống`, in: `${name} là ${t}`, includes: `có ${t}`, includesAny: `có ${t}`, exists: `khách đã cho biết ${name}`, notExists: `khách chưa cho biết ${name}` } as Record<string, string>)[op] ?? `${name} ${op} ${t}`;
  };
  const { all = [], any = [] } = rule.conditions;
  /** Gộp "từ 4 trở lên" và "từ 8 trở xuống" của cùng một ý thành "từ 4 đến 8" */
  const join = (list: typeof all) => list.flatMap((c, i) => {
    const pair = list.find((x, j) => j !== i && x.fact === c.fact && ((c.op === 'gte' && x.op === 'lte') || (c.op === 'lte' && x.op === 'gte')));
    if (!pair) return [compare(fact(c.fact), c.op, c.value)];
    return c.op === 'gte' ? [`${fact(c.fact)} từ ${value(c.value)} đến ${value(pair.value)}`] : [];
  });
  const when = [join(all).join(' và '), any.length ? `ít nhất một ý: ${any.map((c) => compare(fact(c.fact), c.op, c.value)).join('; ')}` : ''].filter(Boolean).join(', và ');
  const then = rule.actions.map((a) => {
    if (a.type === 'assert') return a.value === true ? `ghi nhận: ${fact(a.fact!)}` : `ghi nhận ${fact(a.fact!)} là ${value(a.value)}`;
    const what = compare(FIELD[a.field!] ?? a.field!, a.op!, a.value);
    return a.type === 'require' ? `chỉ giữ căn ${what.startsWith('có ') ? what : `có ${what}`}` : `cộng ${a.weight} điểm cho căn ${what.startsWith('có ') ? what : `có ${what}`}`;
  });
  return { when: when || 'mọi trường hợp', then };
}
