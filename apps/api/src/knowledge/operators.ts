import type { FactValue, Operator } from './types.js';

/** So sánh một giá trị thực tế với giá trị trong luật. Thiếu dữ liệu thì luôn sai, trừ notExists. */
export function compare(actual: FactValue | undefined, op: Operator, expected?: FactValue): boolean {
  if (op === 'exists') return actual !== undefined;
  if (op === 'notExists') return actual === undefined;
  if (actual === undefined || expected === undefined) return false;
  switch (op) {
    case 'eq':
      return actual === expected;
    case 'neq':
      return actual !== expected;
    case 'in':
      return Array.isArray(expected) && typeof actual === 'string' && expected.includes(actual);
    case 'includes':
      return Array.isArray(actual) && (Array.isArray(expected) ? expected.every((v) => actual.includes(v)) : actual.includes(String(expected)));
    case 'includesAny':
      return Array.isArray(actual) && Array.isArray(expected) && expected.some((v) => actual.includes(v));
  }
  if (typeof actual !== 'number' || typeof expected !== 'number') return false;
  switch (op) {
    case 'gt':
      return actual > expected;
    case 'gte':
      return actual >= expected;
    case 'lt':
      return actual < expected;
    case 'lte':
      return actual <= expected;
  }
}
