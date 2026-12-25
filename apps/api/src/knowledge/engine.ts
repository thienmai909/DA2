import { compare } from './operators.js';
import type { Action, Condition, Expression, Facts, FactValue, HardCriterion, Inference, Rule, SoftCriterion, TraceStep, ValueOrExpression } from './types.js';

const SYMBOL: Record<string, string> = { eq: '=', neq: '≠', gt: '>', gte: '≥', lt: '<', lte: '≤', in: 'thuộc', includes: 'có', includesAny: 'có một trong', exists: 'đã biết', notExists: 'chưa biết' };

const show = (v: FactValue | undefined) => (v === undefined ? '' : Array.isArray(v) ? `[${v.join(', ')}]` : String(v));
const describe = (left: string, op: string, value?: FactValue) => `${left} ${SYMBOL[op] ?? op} ${show(value)}`.trim();

/** Trả về các điều kiện đã khớp, hoặc null nếu vế IF chưa đúng. */
function match(rule: Rule, facts: Facts): Condition[] | null {
  const test = (c: Condition) => compare(facts[c.fact], c.op, c.value);
  const all = rule.conditions.all ?? [];
  const any = rule.conditions.any ?? [];
  if (!all.every(test)) return null;
  const hits = any.filter(test);
  if (any.length > 0 && hits.length === 0) return null;
  return [...all, ...hits];
}

const isExpression = (v: ValueOrExpression): v is Expression => typeof v === 'object' && !Array.isArray(v);

/** undefined khi biểu thức cần một sự kiện chưa có hoặc không phải số. */
export function resolveValue(value: ValueOrExpression, facts: Facts): FactValue | undefined {
  if (!isExpression(value)) return value;
  const base = facts[value.fact];
  if (value.multiply === undefined && value.divide === undefined && value.plus === undefined) return base;
  if (typeof base !== 'number') return undefined;
  let n = (base * (value.multiply ?? 1)) / (value.divide ?? 1) + (value.plus ?? 0);
  if (value.round === 'ceil') n = Math.ceil(n);
  if (value.round === 'floor') n = Math.floor(n);
  return n;
}

const specificity = (r: Rule) => (r.conditions.all?.length ?? 0) + (r.conditions.any?.length ? 1 : 0);

/** Giải quyết xung đột: độ ưu tiên, rồi luật cụ thể hơn, rồi theo mã để kết quả luôn ổn định. */
function byPriority(a: Rule, b: Rule) {
  return b.salience - a.salience || specificity(b) - specificity(a) || (a.code < b.code ? -1 : 1);
}

/**
 * Suy diễn tiến: lặp lại chu trình so khớp, chọn luật, thực thi cho tới khi không còn luật nào khớp.
 * Mỗi luật chạy tối đa một lần và sự kiện đã có không bị ghi đè, nên vòng lặp luôn dừng
 * và lựa chọn của khách luôn thắng kết luận của luật.
 */
export function infer(rules: Rule[], input: Facts): Inference {
  const facts: Facts = { ...input };
  const hard: HardCriterion[] = [];
  const soft: SoftCriterion[] = [];
  const trace: TraceStep[] = [];
  const waiting = [...rules].sort(byPriority);

  for (;;) {
    let index = -1;
    let matched: Condition[] | null = null;
    for (let i = 0; i < waiting.length && !matched; i++) {
      matched = match(waiting[i]!, facts);
      index = i;
    }
    if (!matched) break;
    const rule = waiting.splice(index, 1)[0]!;
    const effects = rule.actions.map((a) => apply(a, rule.code)).filter((e) => e !== null);
    trace.push({ step: trace.length + 1, rule: rule.code, name: rule.name, matched: matched.map((c) => describe(c.fact, c.op, c.value)), effects });
  }
  return { facts, hard, soft, trace };

  function apply(action: Action, source: string): string | null {
    const value = resolveValue(action.value, facts);
    if (value === undefined) return null;
    if (action.type === 'assert') {
      if (facts[action.fact] !== undefined) return null;
      facts[action.fact] = value;
      return `suy ra ${describe(action.fact, 'eq', value)}`;
    }
    const { field, op, because } = action;
    if (action.type === 'require') {
      hard.push({ field, op, value, because, source });
      return `bắt buộc ${describe(field, op, value)}`;
    }
    soft.push({ field, op, value, because, source, weight: action.weight, tolerance: action.tolerance });
    return `ưu tiên ${describe(field, op, value)} (+${action.weight})`;
  }
}
