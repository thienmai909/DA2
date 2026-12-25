import assert from 'node:assert/strict';
import { it } from 'node:test';
import { hashPassword, verifyPassword } from '../auth/password.js';
import { allowedActions, refundFor } from '../bookings/state-machine.js';
import { monthRange } from '../commission/commission.module.js';
import { commissionOf, toBps } from '../common/commission.js';
import { formatDate, parseDate, parseStay, today } from '../common/dates.js';
import { quote } from '../common/pricing.js';
import { boundingBox, distanceKm } from '../search/geo.js';

const price = { basePrice: 1_000_000, weekendPrice: 1_500_000, cleaningFee: 100_000, depositPercent: 30 };

it('tính giá cuối tuần cho đêm thứ Sáu và thứ Bảy', () => {
  // 2027-01-07 là thứ Năm: Năm, Sáu, Bảy, Chủ nhật
  const q = quote(price, parseDate('2027-01-07'), 4);
  assert.equal(q.subtotal, 5_000_000);
  assert.equal(q.total, 5_100_000);
  assert.equal(q.depositAmount, 1_530_000);
});
it('từ chối ngày không tồn tại và khoảng ngày sai', () => {
  assert.throws(() => parseDate('2027-02-30'));
  assert.throws(() => parseDate('abc'));
  assert.throws(() => parseStay('2020-01-01', '2020-01-03'));
});
it('hôm nay theo giờ Việt Nam', () => {
  assert.equal(formatDate(today(new Date('2027-01-01T18:00:00Z'))), '2027-01-02');
});
it('chính sách hoàn cọc', () => {
  assert.equal(refundFor(1000, 'GUEST', 7), 1000);
  assert.equal(refundFor(1001, 'GUEST', 3), 500);
  assert.equal(refundFor(1000, 'GUEST', 2), 0);
  assert.equal(refundFor(1000, 'HOST', 0), 1000);
});
it('khách không tự xác nhận được đơn', () => {
  assert.deepEqual(allowedActions('DEPOSIT_PAID', 'GUEST'), ['cancel']);
  assert.deepEqual(allowedActions('COMPLETED', 'ADMIN'), []);
});
it('khoảng cách haversine và khung bao', () => {
  const a = { latitude: 10, longitude: 106 };
  const b = { latitude: 11, longitude: 106 };
  assert.ok(Math.abs(distanceKm(a, b) - 111.19) < 0.1);
  const box = boundingBox(a, 112);
  assert.ok(box.latitude.gte < 9 && box.latitude.lte > 11);
});
it('mật khẩu', async () => {
  const h = await hashPassword('mật khẩu dài');
  assert.ok(await verifyPassword('mật khẩu dài', h));
  assert.ok(!(await verifyPassword('sai', h)));
});
it('hoa hồng: làm tròn tới đồng, tỷ lệ lẻ không sai số', () => {
  assert.equal(commissionOf(5_000_000, 1000), 500_000);
  assert.equal(commissionOf(3_333_333, toBps(12.5)), 416_667);
  assert.equal(toBps(0.3), 30);
  assert.equal(commissionOf(2_000_000_000, 5000), 1_000_000_000);
});
it('tháng báo cáo tính theo giờ Việt Nam', () => {
  const r = monthRange('2026-12');
  assert.equal(r.gte.toISOString(), '2026-11-30T17:00:00.000Z');
  assert.equal(r.lt.toISOString(), '2026-12-31T17:00:00.000Z');
  assert.throws(() => monthRange('2026-13'));
});
