import { OPERATORS, PROPERTY_FIELDS, type Rule } from './types.js';

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);
const isScalar = (v: unknown) => ['string', 'boolean'].includes(typeof v) || (typeof v === 'number' && Number.isFinite(v));
const isStringList = (v: unknown) => Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'string');
const FACT_NAME = /^[a-zA-Z][a-zA-Z0-9]{0,39}$/;
const NUMERIC = ['gt', 'gte', 'lt', 'lte'];

function checkValue(op: unknown, value: unknown, at: string, errors: string[]) {
  if (op === 'exists' || op === 'notExists') return;
  if (NUMERIC.includes(op as string)) {
    if (typeof value !== 'number' || !Number.isFinite(value)) errors.push(`${at}: phép ${op} cần giá trị số`);
  } else if (op === 'in' || op === 'includesAny') {
    if (!isStringList(value)) errors.push(`${at}: phép ${op} cần danh sách chuỗi`);
  } else if (op === 'includes') {
    if (typeof value !== 'string' && !isStringList(value)) errors.push(`${at}: phép includes cần chuỗi hoặc danh sách chuỗi`);
  } else if (!isScalar(value)) errors.push(`${at}: giá trị không hợp lệ`);
}

function checkExpression(v: Record<string, unknown>, at: string, errors: string[]) {
  if (typeof v.fact !== 'string' || !FACT_NAME.test(v.fact)) errors.push(`${at}: biểu thức cần tên sự kiện`);
  for (const key of Object.keys(v)) if (!['fact', 'multiply', 'divide', 'plus', 'round'].includes(key)) errors.push(`${at}: khóa lạ "${key}"`);
  for (const key of ['multiply', 'divide', 'plus']) if (v[key] !== undefined && !Number.isFinite(v[key])) errors.push(`${at}: ${key} phải là số`);
  if (v.divide === 0) errors.push(`${at}: không được chia cho 0`);
  if (v.round !== undefined && v.round !== 'ceil' && v.round !== 'floor') errors.push(`${at}: round chỉ nhận ceil hoặc floor`);
}

/** Kiểm tra luật do admin nhập. Trả về danh sách lỗi, rỗng nghĩa là hợp lệ. */
export function validateRule(rule: Pick<Rule, 'kind'> & { conditions: unknown; actions: unknown }): string[] {
  const errors: string[] = [];
  if (!isObject(rule.conditions)) errors.push('conditions phải là đối tượng có all hoặc any');
  else {
    let count = 0;
    for (const [group, list] of Object.entries(rule.conditions)) {
      if (group !== 'all' && group !== 'any') { errors.push(`conditions: khóa lạ "${group}"`); continue; }
      if (!Array.isArray(list)) { errors.push(`conditions.${group} phải là mảng`); continue; }
      list.forEach((c: unknown, i) => {
        const at = `conditions.${group}[${i}]`;
        count++;
        if (!isObject(c)) return errors.push(`${at}: phải là đối tượng`);
        if (typeof c.fact !== 'string' || !FACT_NAME.test(c.fact)) errors.push(`${at}: thiếu tên sự kiện`);
        if (!OPERATORS.includes(c.op as never)) return errors.push(`${at}: phép so sánh không hợp lệ`);
        checkValue(c.op, c.value, at, errors);
      });
    }
    if (count === 0) errors.push('Luật cần ít nhất một điều kiện');
  }

  if (!Array.isArray(rule.actions) || rule.actions.length === 0) return [...errors, 'Luật cần ít nhất một hành động'];
  const allowed = { INFER: 'assert', HARD: 'require', SOFT: 'prefer' }[rule.kind];
  rule.actions.forEach((a: unknown, i) => {
    const at = `actions[${i}]`;
    if (!isObject(a)) return errors.push(`${at}: phải là đối tượng`);
    if (a.type !== allowed) return errors.push(`${at}: luật ${rule.kind} chỉ được dùng hành động ${allowed}`);
    const expression = isObject(a.value);
    if (expression) checkExpression(a.value as Record<string, unknown>, at, errors);
    if (a.type === 'assert') {
      if (typeof a.fact !== 'string' || !FACT_NAME.test(a.fact)) errors.push(`${at}: thiếu tên sự kiện`);
      if (!expression && !isScalar(a.value) && !isStringList(a.value)) errors.push(`${at}: giá trị không hợp lệ`);
      return;
    }
    if (typeof a.field !== 'string' || !Object.hasOwn(PROPERTY_FIELDS, a.field)) errors.push(`${at}: thuộc tính căn không tồn tại`);
    if (!OPERATORS.includes(a.op as never) || a.op === 'exists' || a.op === 'notExists') errors.push(`${at}: phép so sánh không hợp lệ`);
    else if (!expression) checkValue(a.op, a.value, at, errors);
    if (typeof a.because !== 'string' || !a.because.trim()) errors.push(`${at}: cần câu giải thích (because)`);
    if (a.type === 'prefer') {
      if (typeof a.weight !== 'number' || !(a.weight > 0 && a.weight <= 100)) errors.push(`${at}: weight phải trong khoảng 1 tới 100`);
      if (a.tolerance !== undefined && !(typeof a.tolerance === 'number' && a.tolerance > 0)) errors.push(`${at}: tolerance phải là số dương`);
    }
  });
  return errors;
}
