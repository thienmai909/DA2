import { type Action, type Condition, type FactValue, type Rule } from './types.js';
import { validateRule } from './validate.js';

/** Miền giá trị của một sự kiện khách nhập hoặc một thuộc tính căn. */
export type Domain = { min: number; max: number } | { values: string[] } | { boolean: true } | null;
export interface Vocabulary {
  /** Sự kiện do khách hoặc hệ thống cung cấp. null: nhận mọi giá trị */
  facts: Record<string, Domain>;
  amenities: string[];
}
export interface Warning {
  /** Mã luật cần xem lại */
  rule: string;
  /** error: luật không chạy được. warn: luật chạy nhưng nên xem lại. */
  level: 'error' | 'warn';
  text: string;
}

const list = (v: unknown) => (v === undefined ? [] : [v].flat());
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** Không giá trị nào thỏa cùng lúc mọi điều kiện trên cùng một sự kiện hay thuộc tính. */
export function impossible(tests: { op: string; value?: FactValue }[]): boolean {
  const positive = tests.some((t) => t.op !== 'notExists');
  if (positive && tests.some((t) => t.op === 'notExists')) return true;
  const eq = tests.filter((t) => t.op === 'eq').map((t) => t.value);
  if (eq.some((v) => !same(v, eq[0]))) return true;
  const inLists = tests.filter((t) => t.op === 'in').map((t) => list(t.value));
  if (inLists.length && !inLists[0]!.some((v) => inLists.every((l) => l.includes(v)) && (!eq.length || eq[0] === v))) return true;
  if (eq.length && tests.some((t) => t.op === 'neq' && same(t.value, eq[0]))) return true;
  let low = -Infinity, high = Infinity, open = false;
  for (const { op, value } of tests) {
    if (typeof value !== 'number') continue;
    if (op === 'eq' || op === 'gte' || op === 'gt') { if (value > low || (value === low && op === 'gt')) open = op === 'gt'; low = Math.max(low, value); }
  }
  let openHigh = false;
  for (const { op, value } of tests) {
    if (typeof value !== 'number') continue;
    if (op === 'eq' || op === 'lte' || op === 'lt') { if (value < high || (value === high && op === 'lt')) openHigh = op === 'lt'; high = Math.min(high, value); }
  }
  return low > high || (low === high && (open || openHigh));
}

function impossibleTogether(conditions: Condition[]) {
  const facts = [...new Set(conditions.map((c) => c.fact))];
  return facts.find((f) => impossible(conditions.filter((c) => c.fact === f)));
}

/** Hai luật có thể cùng chạy cho một yêu cầu hay không. Nghi ngờ thì coi như có. */
const canMeet = (a: Rule, b: Rule) => {
  const all = [...(a.conditions.all ?? []), ...(b.conditions.all ?? [])];
  return !impossibleTogether(all) && [a, b].every((r) => !r.conditions.any?.length || r.conditions.any.some((c) => !impossibleTogether([...all, c])));
};

function domainError(op: string, value: FactValue | undefined, domain: Domain): string | null {
  if (!domain || value === undefined) return null;
  if ('values' in domain) {
    const unknown = list(value).filter((v) => !domain.values.includes(String(v)));
    return unknown.length ? `giá trị "${unknown.join(', ')}" không có trong danh sách lựa chọn` : null;
  }
  if ('boolean' in domain) return typeof value === 'boolean' ? null : 'cần giá trị đúng hoặc sai';
  if (typeof value !== 'number') return 'cần giá trị số';
  const { min, max } = domain;
  const never = op === 'eq' ? value < min || value > max : op === 'gte' ? value > max : op === 'gt' ? value >= max : op === 'lte' ? value < min : op === 'lt' ? value <= min : false;
  return never ? `không bao giờ đúng, vì khách chỉ nhập được từ ${min} đến ${max}` : null;
}

/** Soát cả bộ luật: luật hỏng, nhắc tới thứ không tồn tại, không bao giờ chạy, lặp vòng, mâu thuẫn, trùng nhau. */
export function lintRules(rules: Rule[], vocabulary: Vocabulary): Warning[] {
  const out: Warning[] = [];
  const add = (rule: string, level: Warning['level'], text: string) => out.push({ rule, level, text });

  const valid = rules.filter((r) => {
    const errors = validateRule(r);
    if (errors.length) add(r.code, 'error', `Luật sai cấu trúc nên đang bị bỏ qua: ${errors[0]}`);
    return !errors.length;
  });
  const conditionsOf = (r: Rule) => [...(r.conditions.all ?? []), ...(r.conditions.any ?? [])];
  const asserts = (r: Rule) => r.actions.filter((a): a is Extract<Action, { type: 'assert' }> => a.type === 'assert');

  // Giá trị mà các luật có thể kết luận cho từng sự kiện. null: tính bằng biểu thức nên không biết trước
  const derivable = (from: Rule[]) => {
    const values = new Map<string, FactValue[] | null>();
    for (const a of from.flatMap(asserts)) {
      const known = values.get(a.fact);
      values.set(a.fact, known === null || (typeof a.value === 'object' && !Array.isArray(a.value)) ? null : [...(known ?? []), a.value as FactValue]);
    }
    return values;
  };
  const everything = derivable(valid);
  const exists = (fact: string) => Object.hasOwn(vocabulary.facts, fact) || everything.has(fact);

  for (const r of valid) {
    const broken = new Set<string>();
    const missing = [...new Set([...conditionsOf(r).map((c) => c.fact), ...r.actions.flatMap((a) => (typeof a.value === 'object' && !Array.isArray(a.value) ? [a.value.fact] : []))])].filter((f) => !exists(f));
    if (missing.length) add(r.code, 'error', `Nhắc tới thông tin không ai cung cấp: ${missing.join(', ')}`);
    for (const c of conditionsOf(r)) {
      const error = Object.hasOwn(vocabulary.facts, c.fact) ? domainError(c.op, c.value, vocabulary.facts[c.fact]!) : null;
      if (error) { add(r.code, 'error', `Điều kiện về ${c.fact}: ${error}`); broken.add(c.fact); }
      if (c.fact === 'amenities') for (const code of list(c.value)) if (!vocabulary.amenities.includes(String(code))) add(r.code, 'error', `Tiện ích "${code}" không tồn tại`);
    }
    for (const a of r.actions) {
      if (a.type === 'assert') {
        if (Object.hasOwn(vocabulary.facts, a.fact)) add(r.code, 'warn', `Kết luận ${a.fact} trùng tên với thông tin khách nhập. Khi khách đã nhập thì kết luận này bị bỏ qua.`);
      } else if (a.field === 'amenities' && !(typeof a.value === 'object' && !Array.isArray(a.value))) {
        for (const code of list(a.value)) if (!vocabulary.amenities.includes(String(code))) add(r.code, 'error', `Tiện ích "${code}" không tồn tại nên không căn nào đạt`);
      } else if (a.field === 'type' && ['eq', 'in'].includes(a.op) && !list(a.value).some((v) => v === 'HOMESTAY' || v === 'VILLA' || typeof v === 'object')) add(r.code, 'error', 'Loại nhà chỉ có HOMESTAY hoặc VILLA');
    }
    const clash = impossibleTogether(r.conditions.all ?? []);
    if (clash) add(r.code, 'error', `Các điều kiện về ${clash} loại trừ nhau nên luật không bao giờ chạy`);
  }

  // Luật chạy được: lan dần từ thông tin khách nhập cho tới khi không thêm được luật nào
  let reach: Rule[] = [];
  for (;;) {
    const values = derivable(reach);
    const possible = (c: Condition) => {
      if (Object.hasOwn(vocabulary.facts, c.fact)) return !domainError(c.op, c.value, vocabulary.facts[c.fact]!);
      if (c.op === 'notExists') return true;
      const v = values.get(c.fact);
      if (v === undefined) return false;
      return v === null || c.op === 'exists' || v.some((x) => !impossible([{ op: 'eq', value: x }, c]));
    };
    const next = valid.filter((r) => !impossibleTogether(r.conditions.all ?? []) && (r.conditions.all ?? []).every(possible) && (!r.conditions.any?.length || r.conditions.any.some(possible)));
    if (next.length === reach.length) break;
    reach = next;
  }
  const dead = new Set(valid.filter((r) => !reach.includes(r)).map((r) => r.code));

  // Lặp vòng: từ kết luận của luật đi theo các luật khác rồi quay lại chính điều kiện của nó
  const infer = valid.filter((r) => r.kind === 'INFER');
  const nextOf = (r: Rule) => infer.filter((n) => conditionsOf(n).some((c) => asserts(r).some((a) => a.fact === c.fact)));
  const loops = new Set<string>();
  for (const start of infer) {
    if (loops.has(start.code)) continue;
    const from = new Map<string, Rule | null>([[start.code, null]]);
    const queue = [start];
    for (const r of queue) for (const n of nextOf(r)) {
      if (n === start) {
        const path = [r.code];
        for (let p = from.get(r.code); p; p = from.get(p.code)) path.unshift(p.code);
        path.forEach((c) => loops.add(c));
        add(start.code, 'warn', path.length > 1 ? `Lặp vòng: ${[...path, start.code].join(' → ')}. Hệ vẫn dừng, nhưng các luật này đang dựa vào nhau để kết luận.` : 'Kết luận của luật lại là điều kiện của chính nó');
        queue.length = 0;
        break;
      }
      if (!from.has(n.code)) { from.set(n.code, r); queue.push(n); }
    }
  }

  for (const r of valid) {
    if (dead.has(r.code) && !out.some((w) => w.rule === r.code && w.level === 'error')) add(r.code, 'warn', 'Không bao giờ chạy: không có cách nào để điều kiện của luật được thỏa');
    for (const { fact } of asserts(r)) {
      const used = valid.some((o) => conditionsOf(o).some((c) => c.fact === fact) || o.actions.some((a) => typeof a.value === 'object' && !Array.isArray(a.value) && a.value.fact === fact));
      if (!used) add(r.code, 'warn', `Kết luận ${fact} không được luật nào dùng tới`);
    }
  }

  // So từng cặp luật còn sống
  const alive = valid.filter((r) => !dead.has(r.code)).sort((a, b) => (a.code < b.code ? -1 : 1));
  const constant = (v: unknown) => typeof v !== 'object' || Array.isArray(v);
  alive.forEach((a, i) => alive.slice(i + 1).forEach((b) => {
    if (a.kind !== b.kind) return;
    if (same(a.conditions, b.conditions) && same(a.actions, b.actions)) return void add(b.code, 'warn', `Trùng hoàn toàn với luật ${a.code}`);
    if (!canMeet(a, b)) return;
    for (const x of a.actions) for (const y of b.actions) {
      if (x.type === 'assert' && y.type === 'assert') {
        if (x.fact === y.fact && a.salience === b.salience && constant(x.value) && constant(y.value) && !same(x.value, y.value)) add(b.code, 'warn', `Mâu thuẫn với ${a.code}: cùng kết luận ${x.fact} nhưng khác giá trị, lại cùng độ ưu tiên. Hãy cho luật quan trọng hơn độ ưu tiên cao hơn.`);
      } else if (x.type !== 'assert' && y.type !== 'assert' && x.field === y.field && constant(x.value) && constant(y.value) && impossible([x as { op: string; value: FactValue }, y as { op: string; value: FactValue }])) {
        add(b.code, 'warn', a.kind === 'HARD' ? `Mâu thuẫn với ${a.code}: hai luật cùng chạy thì không căn nào đạt cả hai yêu cầu về ${x.field}` : `Ngược với ${a.code}: hai luật cùng chạy sẽ cộng điểm cho hai phía trái nhau về ${x.field}`);
      }
    }
  }));
  return out;
}
