import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { infer, resolveValue } from '../knowledge/engine.js';
import { compare } from '../knowledge/operators.js';
import { failedCriteria, score } from '../knowledge/scoring.js';
import type { Rule, SoftCriterion } from '../knowledge/types.js';
import { validateRule } from '../knowledge/validate.js';
import { seedRules } from '../seed/rules.js';

const rule = (r: Partial<Rule> & Pick<Rule, 'code' | 'conditions' | 'actions'>): Rule => ({ name: r.code, kind: 'INFER', salience: 0, ...r });

describe('bộ suy diễn tiến', () => {
  it('nối chuỗi nhiều luật dù luật viết ngược thứ tự', () => {
    const rules = [
      rule({ code: 'C', salience: 99, conditions: { all: [{ fact: 'b', op: 'eq', value: true }] }, actions: [{ type: 'assert', fact: 'c', value: true }] }),
      rule({ code: 'B', conditions: { all: [{ fact: 'a', op: 'eq', value: true }] }, actions: [{ type: 'assert', fact: 'b', value: true }] }),
    ];
    const r = infer(rules, { a: true });
    assert.deepEqual(r.facts, { a: true, b: true, c: true });
    assert.deepEqual(r.trace.map((t) => t.rule), ['B', 'C']);
  });
  it('dừng khi các luật tạo thành vòng', () => {
    const r = infer([
      rule({ code: 'A', conditions: { all: [{ fact: 'x', op: 'exists' }] }, actions: [{ type: 'assert', fact: 'y', value: 1 }] }),
      rule({ code: 'B', conditions: { all: [{ fact: 'y', op: 'exists' }] }, actions: [{ type: 'assert', fact: 'x', value: 2 }] }),
    ], { x: 1 });
    assert.deepEqual(r.facts, { x: 1, y: 1 });
  });
  it('không ghi đè lựa chọn của khách và không sửa đầu vào', () => {
    const input = { guests: 6, idealBedrooms: 5 };
    assert.equal(infer(seedRules, input).facts.idealBedrooms, 5);
    assert.deepEqual(input, { guests: 6, idealBedrooms: 5 });
  });
  it('luật ưu tiên cao thắng khi hai luật kết luận khác nhau', () => {
    assert.equal(infer(seedRules, { groupType: 'couple', guests: 4 }).facts.idealBedrooms, 1);
    assert.equal(infer(seedRules, { groupType: 'friends', guests: 5 }).facts.idealBedrooms, 3);
  });
  it('tính biểu thức và bỏ qua khi thiếu sự kiện', () => {
    assert.equal(resolveValue({ fact: 'g', divide: 4, round: 'ceil' }, { g: 9 }), 3);
    assert.equal(resolveValue({ fact: 'thieu', plus: 1 }, {}), undefined);
  });
  it('gia đình nhiều thế hệ ở dài ngày mùa hè', () => {
    const r = infer(seedRules, { groupType: 'family', guests: 9, children: 2, elderly: 2, nights: 5, month: 6 });
    assert.equal(r.facts.multiGeneration, true);
    assert.equal(r.facts.needKitchen, true);
    assert.deepEqual(r.hard.map((h) => h.source).sort(), ['R20', 'R21']);
    for (const code of ['R31', 'R32', 'R33', 'R36', 'R38']) assert.ok(r.soft.some((s) => s.source === code), code);
  });
  it('không có đầu vào thì không luật nào chạy', () => assert.equal(infer(seedRules, {}).trace.length, 0));
});

describe('chấm điểm', () => {
  const soft = (s: Partial<SoftCriterion>): SoftCriterion => ({ field: 'bedrooms', op: 'gte', value: 4, weight: 10, because: 'x', source: 'T', ...s });
  it('cộng một phần điểm trong dung sai', () => {
    assert.equal(score({ bedrooms: 3 }, [soft({ tolerance: 2 })]).score, 50);
    assert.equal(score({ bedrooms: 1 }, [soft({ tolerance: 2 })]).score, 0);
    assert.equal(score({ bedrooms: 9 }, [soft({ tolerance: 2 })]).score, 100);
  });
  it('điểm theo trọng số, tách phần đạt và phần thiếu', () => {
    const r = score({ bedrooms: 4, amenities: [] }, [soft({ weight: 30 }), soft({ field: 'amenities', op: 'includes', value: 'pool', weight: 10 })]);
    assert.equal(r.score, 75);
    assert.equal(r.reasons.length, 1);
    assert.equal(r.missing[0]!.points, 25);
  });
  it('không có tiêu chí thì không có điểm', () => assert.equal(score({}, []).score, null));
  it('luật cứng loại căn thiếu dữ liệu', () => assert.equal(failedCriteria({}, [soft({})]).length, 1));
});

describe('phép so sánh', () => {
  it('danh sách', () => {
    assert.ok(compare(['a', 'b'], 'includes', ['a', 'b']));
    assert.ok(!compare(['a'], 'includes', ['a', 'b']));
    assert.ok(compare(['a'], 'includesAny', ['z', 'a']));
    assert.ok(!compare('5', 'gte', 3));
  });
});

describe('kiểm tra luật do admin nhập', () => {
  it('toàn bộ luật mẫu hợp lệ và không trùng mã', () => {
    for (const r of seedRules) assert.deepEqual(validateRule(r), [], r.code);
    assert.equal(new Set(seedRules.map((r) => r.code)).size, seedRules.length);
  });
  it('từ chối luật sai', () => {
    const conditions = { all: [{ fact: 'guests', op: 'gte', value: 1 }] };
    const bad = [
      { kind: 'INFER' as const, conditions: {}, actions: [{ type: 'assert', fact: 'a', value: 1 }] },
      { kind: 'INFER' as const, conditions, actions: [{ type: 'require', field: 'bedrooms', op: 'gte', value: 1, because: 'x' }] },
      { kind: 'HARD' as const, conditions, actions: [{ type: 'require', field: 'constructor', op: 'gte', value: 1, because: 'x' }] },
      { kind: 'HARD' as const, conditions, actions: [{ type: 'require', field: 'bedrooms', op: 'gte', value: { fact: 'guests', divide: 0 }, because: 'x' }] },
      { kind: 'SOFT' as const, conditions, actions: [{ type: 'prefer', field: 'bedrooms', op: 'gte', value: 1, weight: -5, because: 'x' }] },
      { kind: 'INFER' as const, conditions: { all: [null] }, actions: [null] },
    ];
    for (const r of bad) assert.ok(validateRule(r).length > 0, JSON.stringify(r));
  });
});
