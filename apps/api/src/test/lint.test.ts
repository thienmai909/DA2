import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { infer } from '../knowledge/engine.js';
import { impossible, lintRules, type Vocabulary } from '../knowledge/lint.js';
import { runScenarios } from '../knowledge/scenarios.js';
import { rank, score } from '../knowledge/scoring.js';
import type { Action, Candidate, Rule, SoftCriterion } from '../knowledge/types.js';
import { validateRule } from '../knowledge/validate.js';
import { factDomains } from '../search/criteria.js';
import { amenities } from '../seed/data.js';
import { seedRules } from '../seed/rules.js';

const vocabulary: Vocabulary = { facts: factDomains(['Đà Lạt']), amenities: amenities.map((a) => a.code) };
const rule = (code: string, kind: Rule['kind'], all: object[], actions: object[], salience = 50): Rule => ({ code, name: code, kind, salience, conditions: { all: all as never }, actions: actions as Action[] });
const say = (fact: string, value: unknown) => ({ type: 'assert', fact, value });
const need = (field: string, op: string, value: unknown) => ({ type: 'require', field, op, value, because: 'x' });
const like = (field: string, op: string, value: unknown) => ({ type: 'prefer', field, op, value, because: 'x', weight: 10 });
const texts = (rules: Rule[]) => lintRules(rules, vocabulary).map((w) => `${w.rule} ${w.level} ${w.text}`);
const has = (rules: Rule[], pattern: RegExp) => assert.ok(texts(rules).some((t) => pattern.test(t)), `${pattern} không có trong:\n${texts(rules).join('\n')}`);

describe('soát bộ luật', () => {
  it('bộ luật khởi tạo không có cảnh báo', () => assert.deepEqual(texts(seedRules), []));
  it('luật hỏng, sự kiện, tiện ích, giá trị không tồn tại', () => {
    has([rule('A1', 'HARD', [], [])], /A1 error Luật sai cấu trúc/);
    has([rule('A1', 'HARD', [{ fact: 'thuCung', op: 'exists' }], [need('bedrooms', 'gte', 1)])], /A1 error .*thuCung/);
    has([rule('A1', 'HARD', [{ fact: 'guests', op: 'exists' }], [need('bedrooms', 'gte', { fact: 'laLa', divide: 2 })])], /A1 error .*laLa/);
    has([rule('A1', 'SOFT', [{ fact: 'guests', op: 'exists' }], [like('amenities', 'includes', 'sauna')])], /A1 error Tiện ích "sauna"/);
    has([rule('A1', 'SOFT', [{ fact: 'purpose', op: 'eq', value: 'wedding' }], [like('bedrooms', 'gte', 1)])], /A1 error .*wedding/);
    has([rule('A1', 'SOFT', [{ fact: 'guests', op: 'gte', value: 100 }], [like('bedrooms', 'gte', 1)])], /A1 error .*không bao giờ đúng/);
  });
  it('luật không bao giờ chạy', () => {
    has([rule('A1', 'HARD', [{ fact: 'guests', op: 'gte', value: 9 }, { fact: 'guests', op: 'lt', value: 9 }], [need('bedrooms', 'gte', 1)])], /A1 error .*loại trừ nhau/);
    has([rule('A1', 'INFER', [{ fact: 'guests', op: 'gte', value: 9 }], [say('nhom', 'dong')]), rule('A2', 'SOFT', [{ fact: 'nhom', op: 'eq', value: 'it' }], [like('bedrooms', 'gte', 1)])], /A2 warn Không bao giờ chạy/);
  });
  it('lặp vòng', () => {
    const loop = [rule('A1', 'INFER', [{ fact: 'b', op: 'eq', value: true }], [say('a', true)]), rule('A2', 'INFER', [{ fact: 'a', op: 'eq', value: true }], [say('b', true)])];
    has(loop, /A1 warn Lặp vòng: A1 → A2 → A1/);
    has(loop, /A2 warn Không bao giờ chạy/);
    assert.deepEqual(infer(loop, {}).trace, []);
    assert.equal(infer(loop, { a: true }).trace.length, 2, 'lặp vòng vẫn dừng');
  });
  it('mâu thuẫn, trùng, kết luận bỏ phí', () => {
    const when = [{ fact: 'guests', op: 'gte', value: 4 }];
    has([rule('A1', 'HARD', when, [need('bedrooms', 'gte', 5)]), rule('A2', 'HARD', when, [need('bedrooms', 'lte', 2)])], /A2 warn Mâu thuẫn với A1/);
    has([rule('A1', 'SOFT', when, [like('areaM2', 'gte', 500)]), rule('A2', 'SOFT', when, [like('areaM2', 'lte', 50)])], /A2 warn Ngược với A1/);
    has([rule('A1', 'INFER', when, [say('co', 'to')]), rule('A2', 'INFER', when, [say('co', 'nho')])], /A2 warn Mâu thuẫn với A1/);
    has([rule('A1', 'INFER', when, [say('co', 'to')])], /A1 warn Kết luận co không được luật nào dùng/);
    has([rule('A1', 'HARD', when, [need('bedrooms', 'gte', 5)]), { ...rule('A2', 'HARD', when, [need('bedrooms', 'gte', 5)]) }], /A2 warn Trùng hoàn toàn/);
    const apart = texts([rule('A1', 'HARD', [{ fact: 'guests', op: 'lt', value: 4 }], [need('bedrooms', 'lte', 2)]), rule('A2', 'HARD', when, [need('bedrooms', 'gte', 5)])]);
    assert.deepEqual(apart, [], 'hai luật không thể cùng chạy thì không mâu thuẫn');
  });
  it('khoảng số', () => {
    assert.ok(impossible([{ op: 'gt', value: 3 }, { op: 'lte', value: 3 }]));
    assert.ok(!impossible([{ op: 'gte', value: 3 }, { op: 'lte', value: 3 }]));
    assert.ok(impossible([{ op: 'exists' }, { op: 'notExists' }]));
    assert.ok(impossible([{ op: 'in', value: ['a'] }, { op: 'eq', value: 'b' }]));
  });
});

describe('tình huống chuẩn', () => {
  it('bộ luật khởi tạo đạt mọi tình huống', () => { for (const r of runScenarios(seedRules)) assert.deepEqual(r.problems, [], `${r.code} ${r.name}`); });
  it('bỏ một luật quan trọng thì bộ tình huống phát hiện được', () => {
    for (const code of ['R06', 'R14', 'R21', 'R22']) assert.ok(runScenarios(seedRules.filter((r) => r.code !== code)).some((r) => !r.ok), code);
  });
  it('không có luật nào thì vẫn chạy, chỉ báo khác mong đợi', () => assert.ok(runScenarios([]).every((r) => !r.problems.some((p) => p.startsWith('Hệ báo lỗi')))));
});

describe('dữ liệu thiếu', () => {
  const soft = [{ field: 'ratingAvg', op: 'gte', value: 4.5, weight: 10, tolerance: 1.5, because: 'Đánh giá tốt', source: 'S' }] as SoftCriterion[];
  it('căn chưa có đánh giá đứng giữa căn tốt và căn kém', () => {
    const [good, none, bad] = [{ ratingAvg: 5 }, {}, { ratingAvg: 2 }].map((c) => score(c, soft));
    assert.deepEqual([good!.score, none!.score, bad!.score], [100, 50, 0]);
    assert.equal(none!.unknown.length, 1);
    assert.equal(none!.missing.length, 0, 'thiếu dữ liệu không bị kể là điểm trừ');
  });
  it('dữ liệu ngẫu nhiên, khuyết bất kỳ: không lỗi, điểm trong 0 đến 100, thứ tự không đổi', () => {
    let seed = 7;
    const rnd = (n: number) => { seed = (seed * 48271) % 2147483647; return seed % n; };
    const full: Candidate = { type: 'VILLA', city: 'Sa Pa', bedrooms: 3, beds: 4, bathrooms: 2, maxGuests: 9, areaM2: 90, nightlyPrice: 900_000, pricePerGuest: 100_000, distanceKm: 2, ratingAvg: 4, ratingCount: 3, amenities: ['wifi', 'bbq'] };
    for (let n = 0; n < 300; n++) {
      const homes = Array.from({ length: 12 }, (_, i) => ({ id: `h${i}`, candidate: Object.fromEntries(Object.entries(full).filter(() => rnd(3) > 0)) as Candidate }));
      const inference = infer(seedRules, { guests: 1 + rnd(20), purpose: ['party', 'work', 'relax'][rnd(3)]!, groupType: 'family', month: 1 + rnd(12), nights: 1 + rnd(9) });
      const a = rank(homes, [], inference);
      const b = rank([...homes].reverse(), [], inference);
      assert.deepEqual(a.ranked.map((r) => r.item.id), b.ranked.map((r) => r.item.id));
      for (const r of a.ranked) assert.ok(r.score === null || (r.score >= 0 && r.score <= 100));
    }
  });
  it('mọi luật khởi tạo đều qua được kiểm tra khi lưu', () => assert.ok(seedRules.every((r) => validateRule(r).length === 0)));
});
