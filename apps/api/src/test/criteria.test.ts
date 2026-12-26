import assert from 'node:assert/strict';
import { it } from 'node:test';
import { failedCriteria } from '../knowledge/scoring.js';
import { CRITERIA, type CriterionDef, parseCriteria } from '../search/criteria.js';
import { prefilter } from '../search/prefilter.js';

it('thêm một tiêu chí mới chỉ cần một mục khai báo', () => {
  const area: CriterionDef = { key: 'minArea', label: 'Diện tích từ', section: 'Bộ lọc', kind: 'number', min: 10, max: 1000, step: 1, filter: { field: 'areaM2', op: 'gte', because: 'Đủ rộng' } };
  const r = parseCriteria({ minArea: 100 }, false, [...CRITERIA, area]);
  assert.deepEqual(r.errors, []);
  assert.deepEqual(r.facts, { minArea: 100 });
  assert.deepEqual(prefilter(r.chosen), [{ areaM2: { gte: 100 } }]);
  assert.equal(failedCriteria({ areaM2: 90 }, r.chosen).length, 1);
  assert.equal(failedCriteria({}, r.chosen).length, 1, 'chưa rõ diện tích thì không qua được bộ lọc diện tích');
});
it('bỏ một tiêu chí thì phần còn lại vẫn chạy', () => {
  const defs = CRITERIA.filter((c) => c.key !== 'guests');
  assert.deepEqual(parseCriteria({ children: 2 }, false, defs).errors, []);
  assert.equal(parseCriteria({ guests: 2 }, false, defs).errors.length, 1);
});
it('từ chối giá trị sai', () => {
  const bad: Record<string, unknown>[] = [{ guests: 0 }, { guests: 1.5 }, { guests: '4' }, { guests: null }, { groupType: 'x' }, { amenities: 'pool' }, { amenities: [1] }, { minPrice: 5, maxPrice: 1 }, { guests: 2, children: 3 }, { radiusKm: 5 }, { constructor: 1 }];
  for (const input of bad) assert.equal(parseCriteria(input, false).errors.length, 1, JSON.stringify(input));
});
it('mã tiêu chí không trùng nhau', () => assert.equal(new Set(CRITERIA.map((c) => c.key)).size, CRITERIA.length));
