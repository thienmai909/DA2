import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import sharp from 'sharp';
import { COLUMNS, type Key } from '../admin/columns.js';
import { AppModule } from '../app.module.js';
import { hashPassword } from '../auth/password.js';
import { BookingsService } from '../bookings/bookings.service.js';
import { addDays, formatDate, today } from '../common/dates.js';
import { PrismaService } from '../common/prisma.service.js';
import { readXlsx, writeXlsx } from '../common/sheet.js';
import { PaymentsService } from '../payments/payments.module.js';
import { amenities } from '../seed/data.js';
import { seedRules } from '../seed/rules.js';
import { VnpayProvider } from '../payments/vnpay.js';
import { configure } from '../setup.js';

let app: INestApplication, db: PrismaService, base: string;
let guest: string, guest2: string, host: string, host2: string, admin: string;
let villa: string, small: string;
const day = (n: number) => formatDate(addDays(today(), n));
const PASSWORD = 'mat-khau-kiem-thu';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
async function call(method: string, path: string, body?: unknown, cookie?: string): Promise<{ status: number; body: any; cookie: string }> {
  const res = await fetch(`${base}/api${path}`, { method, headers: { 'content-type': 'application/json', ...(cookie && { cookie }) }, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null, cookie: (res.headers.get('set-cookie') ?? '').split(';')[0]! };
}
const book = (cookie: string, propertyId: string, from: number, to: number, guests = 2) => call('POST', '/bookings', { propertyId, checkIn: day(from), checkOut: day(to), guests }, cookie);
const act = (id: string, action: string, cookie: string) => call('POST', `/bookings/${id}/actions`, { action }, cookie);
async function pay(id: string, cookie: string, success = true) {
  const { body } = await call('POST', `/bookings/${id}/deposit`, {}, cookie);
  const ref = body.url.split('/').pop();
  return { ref, result: await call('POST', `/payments/mock/${ref}`, { success }, cookie) };
}

before(async () => {
  app = configure(await NestFactory.create(AppModule, { logger: ['error'] }));
  await app.listen(0, '127.0.0.1');
  base = (await app.getUrl()).replace('[::1]', '127.0.0.1');
  db = app.get(PrismaService);
  await db.$executeRaw`TRUNCATE "User", "Amenity", "Rule", "Property", "Booking", "Payment", "Review", "Occupancy", "Setting", "Settlement", "AdPackage", "AdOrder", "AuditLog" CASCADE`;
  await db.amenity.createMany({ data: amenities });
  await db.rule.createMany({ data: seedRules.map((r) => ({ ...r, conditions: r.conditions as object, actions: r.actions as object[] })) });
  const passwordHash = await hashPassword(PASSWORD);
  const names = { guest: 'GUEST', guest2: 'GUEST', host: 'HOST', host2: 'HOST', admin: 'ADMIN' } as const;
  const cookies: Record<string, string> = {};
  for (const [name, role] of Object.entries(names)) {
    await db.user.create({ data: { email: `${name}@test.vn`, fullName: name, role, passwordHash } });
    cookies[name] = (await call('POST', '/auth/login', { email: `${name}@test.vn`, password: PASSWORD })).cookie;
  }
  ({ guest, guest2, host, host2, admin } = cookies as Record<string, string> as never);

  const make = async (data: object) => {
    const r = await call('POST', '/properties', {
      title: 'Căn kiểm thử', description: 'Mô tả đủ dài cho căn kiểm thử', type: 'VILLA', address: 'Số 1 đường thử', city: 'Đà Lạt', latitude: 11.94, longitude: 108.44,
      bedrooms: 4, beds: 5, bathrooms: 3, maxGuests: 10, areaM2: 200, basePrice: 2_000_000, cleaningFee: 0, depositPercent: 30, amenities: [], media: [], ...data,
    }, host);
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.equal((await call('GET', `/properties/${r.body.id}`)).status, 404, 'căn chưa duyệt phải ẩn');
    await call('PATCH', `/admin/properties/${r.body.id}/status`, { status: 'APPROVED' }, admin);
    return r.body.id as string;
  };
  villa = await make({ title: 'Villa gia đình', amenities: ['fence', 'kids_area', 'kitchen', 'ground_floor_room', 'wifi'] });
  small = await make({ title: 'Nhà nhỏ xa trung tâm', type: 'HOMESTAY', bedrooms: 1, maxGuests: 8, basePrice: 800_000, latitude: 12.5, amenities: ['pool'] });
});
after(() => app?.close());

describe('tài khoản và phân quyền', () => {
  it('đăng ký, trùng email, sai mật khẩu', async () => {
    const dto = { email: 'Moi@Test.vn', password: 'matkhau123', fullName: 'Người Mới', role: 'GUEST' };
    const r = await call('POST', '/auth/register', dto);
    assert.equal(r.status, 201);
    assert.equal(r.body.user.passwordHash, undefined);
    assert.equal((await call('GET', '/auth/me', undefined, r.cookie)).body.user.email, 'moi@test.vn');
    assert.equal((await call('POST', '/auth/register', dto)).status, 409);
    assert.equal((await call('POST', '/auth/login', { email: 'moi@test.vn', password: 'sai' })).status, 401);
  });
  it('không tự đăng ký làm admin', async () => {
    assert.equal((await call('POST', '/auth/register', { email: 'x@test.vn', password: 'matkhau123', fullName: 'Xấu', role: 'ADMIN' })).status, 400);
  });
  it('chặn sai quyền', async () => {
    assert.equal((await call('GET', '/bookings')).status, 401);
    assert.equal((await call('GET', '/admin/rules', undefined, host)).status, 403);
    assert.equal((await call('PATCH', `/properties/${villa}`, { title: 'Chiếm quyền' }, host2)).status, 403);
    assert.equal((await call('PATCH', `/properties/${villa}`, { status: 'APPROVED' }, host)).status, 400, 'không nhận trường lạ');
  });
  it('từ chối đường dẫn media nguy hiểm', async () => {
    assert.equal((await call('PATCH', `/properties/${villa}`, { media: [{ kind: 'IMAGE', url: 'javascript:alert(1)' }] }, host)).status, 400);
  });
});

describe('tìm kiếm bằng hệ luật', () => {
  it('xếp villa gia đình lên đầu và giải thích', async () => {
    const { status, body } = await call('POST', '/search', { criteria: { groupType: 'family', guests: 4, children: 1, elderly: 1 } }, admin);
    assert.equal(status, 200);
    assert.equal(body.items[0].id, villa);
    assert.ok(body.items[0].score > body.items[1].score);
    assert.ok(body.items[0].reasons.some((r: { source: string }) => r.source === 'R33'));
    assert.ok(body.inference.trace.some((t: { rule: string }) => t.rule === 'R06'));
  });
  it('khách và chủ nhà chỉ thấy lý do bằng lời, không thấy mã luật', async () => {
    for (const who of [undefined, guest, host]) {
      const { body } = await call('POST', '/search', { criteria: { groupType: 'family', guests: 4, children: 1, elderly: 1 } }, who);
      assert.equal(body.inference, undefined);
      assert.ok(body.items[0].reasons.length > 0);
      for (const r of [...body.items[0].reasons, ...body.items[0].missing]) assert.deepEqual(Object.keys(r), ['text']);
    }
  });
  it('luật cứng loại căn thiếu phòng', async () => {
    const { body } = await call('POST', '/search', { criteria: { guests: 8 } });
    assert.deepEqual(body.items.map((i: { id: string }) => i.id), [villa]);
    assert.equal(body.relaxed, false);
  });
  it('nới luật suy ra khi không còn căn nào, nhưng giữ lựa chọn của khách', async () => {
    const { body } = await call('POST', '/search', { criteria: { guests: 8, maxPrice: 1_000_000 } });
    assert.equal(body.relaxed, true);
    assert.deepEqual(body.items.map((i: { id: string }) => i.id), [small]);
    assert.ok(body.items[0].failed.length > 0);
    assert.equal((await call('POST', '/search', { criteria: { maxPrice: 100_000 } })).body.total, 0);
  });
  it('lọc tiện ích và khoảng cách', async () => {
    assert.deepEqual((await call('POST', '/search', { criteria: { amenities: ['pool'] } })).body.items.map((i: { id: string }) => i.id), [small]);
    const near = await call('POST', '/search', { latitude: 11.94, longitude: 108.44, criteria: { radiusKm: 5 } });
    assert.deepEqual(near.body.items.map((i: { id: string }) => i.id), [villa]);
    assert.equal((await call('POST', '/search', { criteria: { radiusKm: 5 } })).status, 400);
  });
  it('bản đồ nhận vị trí của mọi căn khớp, đúng bộ lọc', async () => {
    const all = (await call('POST', '/search', { map: true })).body;
    assert.equal(all.pins.length, all.total);
    assert.deepEqual(Object.keys(all.pins[0]).sort(), ['bedrooms', 'city', 'cover', 'id', 'latitude', 'longitude', 'maxGuests', 'nightlyPrice', 'ratingAvg', 'ratingCount', 'title', 'type']);
    const near = (await call('POST', '/search', { map: true, page: 9, latitude: 11.94, longitude: 108.44, criteria: { radiusKm: 5 } })).body;
    assert.deepEqual([near.items.length, near.pins.map((p: { id: string }) => p.id)], [0, [villa]]);
    assert.equal((await call('POST', '/search', {})).body.pins, undefined);
    assert.equal((await call('POST', '/search', { map: 'co' })).status, 400);
  });
  it('danh mục tiêu chí đủ để giao diện tự dựng biểu mẫu', async () => {
    const { body } = await call('GET', '/search/criteria');
    const find = (key: string) => body.criteria.find((c: { key: string }) => c.key === key);
    assert.deepEqual(find('city').options, [{ value: 'Đà Lạt', label: 'Đà Lạt', count: 2, cover: null }]);
    assert.equal(find('amenities').options.length, amenities.length);
    assert.equal((await call('POST', '/search', { criteria: { khongCo: 1 } })).status, 400);
  });
  it('báo luật dùng sự kiện không ai cung cấp', async () => {
    const rule = { code: 'LA1', name: 'Luật lạ', kind: 'INFER', salience: 1, enabled: true, conditions: { all: [{ fact: 'thuCung', op: 'gte', value: 1 }] }, actions: [{ type: 'assert', fact: 'coThuCung', value: true }] };
    const { id } = (await call('POST', '/admin/rules', rule, admin)).body;
    const { rules } = (await call('GET', '/admin/rules', undefined, admin)).body;
    assert.deepEqual(rules.filter((r: { missingFacts: string[] }) => r.missingFacts.length).map((r: { code: string; missingFacts: string[] }) => [r.code, r.missingFacts]), [['LA1', ['thuCung']]]);
    assert.equal((await call('DELETE', `/admin/rules/${id}`, undefined, admin)).status, 204);
  });
  it('admin sửa luật thì kết quả đổi ngay', async () => {
    const { rules } = (await call('GET', '/admin/rules', undefined, admin)).body;
    const { id, updatedAt: _, missingFacts: _m, ...r21 } = rules.find((r: { code: string }) => r.code === 'R21');
    assert.equal((await call('PUT', `/admin/rules/${id}`, { ...r21, enabled: false }, admin)).status, 200);
    assert.equal((await call('POST', '/search', { criteria: { guests: 8 } })).body.total, 2);
    assert.equal((await call('PUT', `/admin/rules/${id}`, { ...r21, actions: [] }, admin)).status, 400);
    await call('PUT', `/admin/rules/${id}`, r21, admin);
  });
  it('mỗi lần thêm, sửa, xóa luật đều có trong nhật ký, lưu mà không đổi gì thì không ghi', async () => {
    const rule = { code: 'NK1', name: 'Luật ghi nhật ký', kind: 'SOFT', salience: 1, enabled: true, conditions: { all: [{ fact: 'guests', op: 'gte', value: 2 }] }, actions: [{ type: 'prefer', field: 'bedrooms', op: 'gte', value: 2, weight: 5, because: 'Có hai phòng ngủ' }] };
    const { id } = (await call('POST', '/admin/rules', rule, admin)).body;
    assert.equal((await call('PUT', `/admin/rules/${id}`, rule, admin)).status, 200);
    assert.equal((await call('PUT', `/admin/rules/${id}`, { ...rule, salience: 7, enabled: false }, admin)).status, 200);
    assert.equal((await call('DELETE', `/admin/rules/${id}`, undefined, admin)).status, 204);
    const logs = (await call('GET', '/admin/logs', undefined, admin)).body.filter((l: { target: string }) => l.target === 'NK1 Luật ghi nhật ký');
    assert.deepEqual(logs.map((l: { action: string; detail: { changed?: string } }) => [l.action, l.detail.changed]), [['rule.delete', undefined], ['rule.save', 'độ ưu tiên, bật hoặc tắt'], ['rule.save', 'thêm mới']]);
    assert.equal(logs[0].detail.before.actions[0].weight, 5);
  });
  it('mã sai dạng trong đường dẫn trả câu tiếng Việt', async () => {
    const res = await call('GET', '/properties/khong-co');
    assert.equal(res.status, 404);
    assert.match(res.body.message, /Không tìm thấy/);
  });
});

describe('đặt phòng', () => {
  it('hai mươi yêu cầu cùng lúc chỉ một đơn thành công', async () => {
    const results = await Promise.all(Array.from({ length: 20 }, (_, i) => book(i % 2 ? guest : guest2, villa, 10 + (i % 3), 14)));
    const codes = results.map((r) => r.status);
    assert.equal(codes.filter((s) => s === 201).length, 1, codes.join());
    assert.equal(codes.filter((s) => s === 409).length, 19, codes.join());
    const busy = (await call('GET', `/properties/${villa}/calendar`)).body;
    assert.equal(busy.length, 1);
    assert.deepEqual(Object.keys(busy[0]), ['startDate', 'endDate']);
    assert.equal((await call('POST', '/search', { checkIn: day(11), checkOut: day(13) })).body.items.some((i: { id: string }) => i.id === villa), false);
  });
  it('ngày trả phòng của đơn này là ngày nhận của đơn khác', async () => {
    assert.equal((await book(guest, villa, 14, 16)).status, 201);
  });
  it('chủ nhà khóa lịch không đè lên đơn', async () => {
    const block = (a: number, b: number, c = host) => call('POST', `/properties/${villa}/blocks`, { startDate: day(a), endDate: day(b) }, c);
    assert.equal((await block(13, 15)).status, 409);
    assert.equal((await block(20, 22, host2)).status, 403);
    assert.equal((await block(20, 22)).status, 201);
    assert.equal((await book(guest, villa, 21, 23)).status, 409);
  });
  it('kiểm tra đầu vào', async () => {
    assert.equal((await book(guest, villa, 30, 32, 11)).status, 400);
    assert.equal((await book(guest, villa, -2, 2)).status, 400);
    assert.equal((await book(host, villa, 30, 32)).status, 400);
  });
  it('vòng đời đầy đủ, đánh giá đúng một lần', async () => {
    const b = (await book(guest, villa, 40, 42)).body;
    assert.equal((await call('GET', `/bookings/${b.id}`, undefined, guest2)).status, 404);
    assert.equal((await act(b.id, 'confirm', host)).status, 409, 'chưa cọc thì chưa xác nhận được');
    const { ref, result } = await pay(b.id, guest);
    assert.equal(result.status, 200);
    await call('POST', `/payments/mock/${ref}`, { success: true }, guest);
    assert.equal((await act(b.id, 'confirm', guest)).status, 403);
    assert.equal((await act(b.id, 'confirm', host2)).status, 404);
    const confirmed = await act(b.id, 'confirm', host);
    assert.equal(confirmed.body.status, 'CONFIRMED');
    assert.equal(confirmed.body.events.length, 3, 'gọi lại thanh toán không ghi thêm lịch sử');
    assert.equal((await act(b.id, 'check_in', host)).status, 400, 'chưa tới ngày');
    const review = { rating: 4, comment: 'Kỳ nghỉ rất thoải mái' };
    assert.equal((await call('POST', `/bookings/${b.id}/review`, review, guest)).status, 409);
    await db.booking.update({ where: { id: b.id }, data: { checkIn: addDays(today(), -1) } });
    assert.equal((await act(b.id, 'check_in', host)).status, 200);
    assert.equal((await act(b.id, 'complete', host)).body.status, 'COMPLETED');
    assert.equal((await call('POST', `/bookings/${b.id}/review`, review, guest2)).status, 404);
    const twice = await Promise.all([1, 2].map(() => call('POST', `/bookings/${b.id}/review`, review, guest)));
    assert.deepEqual(twice.map((r) => r.status).sort(), [201, 409]);
    const p = (await call('GET', `/properties/${villa}`)).body;
    assert.deepEqual([p.ratingAvg, p.ratingCount], [4, 1]);
  });
  it('thanh toán thất bại thì thử lại được', async () => {
    const b = (await book(guest, small, 5, 6)).body;
    await pay(b.id, guest, false);
    assert.equal((await call('GET', `/bookings/${b.id}`, undefined, guest)).body.status, 'PENDING_DEPOSIT');
    // Mở cổng ở ba tab rồi trả tiền cả ba cùng lúc: chỉ một khoản được tính là cọc, hai khoản kia phải hoàn
    const refs = (await Promise.all([1, 2, 3].map(() => call('POST', `/bookings/${b.id}/deposit`, {}, guest)))).map((r) => r.body.url.split('/').pop() as string);
    assert.equal(new Set(refs).size, 3);
    const done = await Promise.all(refs.map((ref) => call('POST', `/payments/mock/${ref}`, { success: true }, guest)));
    assert.deepEqual(done.map((r) => r.body.outcome).sort(), ['needs_refund', 'needs_refund', 'paid']);
    assert.equal((await call('GET', `/bookings/${b.id}`, undefined, guest)).body.status, 'DEPOSIT_PAID');
    const extra = (await call('GET', '/admin/payments', undefined, admin)).body.rows.filter((r: { needsRefund: boolean }) => r.needsRefund);
    assert.equal(extra.length, 2);
    const twice = await Promise.all([1, 2].map(() => call('POST', `/admin/payments/${extra[0].id}/refunded`, {}, admin)));
    assert.deepEqual(twice.map((r) => r.status).sort(), [200, 409], 'không hoàn hai lần');
    assert.equal((await call('POST', `/admin/payments/${extra[1].id}/refunded`, {}, host)).status, 403);
  });
  it('hủy sau khi cọc thì trả lịch và chờ hoàn tiền', async () => {
    const b = (await book(guest, small, 20, 22)).body;
    await pay(b.id, guest);
    const c = (await act(b.id, 'cancel', guest)).body;
    assert.equal(c.status, 'REFUND_PENDING');
    assert.equal(c.refundAmount, b.depositAmount);
    assert.equal((await book(guest2, small, 20, 22)).status, 201);
    assert.equal((await act(b.id, 'mark_refunded', host)).status, 403);
    assert.equal((await act(b.id, 'mark_refunded', admin)).body.status, 'REFUNDED');
  });
  it('chi tiết đơn: mỗi vai trò chỉ thấy phần của mình', async () => {
    const b = (await book(guest, small, 30, 32)).body;
    assert.equal(b.cancelRefund, 0, 'chưa cọc thì không có gì để hoàn');
    await pay(b.id, guest);
    const [g, h, a] = await Promise.all([guest, host, admin].map(async (who) => (await call('GET', `/bookings/${b.id}`, undefined, who)).body));
    assert.deepEqual([g.viewer, h.viewer, a.viewer], ['GUEST', 'HOST', 'ADMIN']);
    assert.deepEqual([g.commission, 'provider' in g.payments[0], 'provider' in h.payments[0], a.payments[0].provider], [undefined, false, false, 'mock']);
    assert.ok(h.commission && a.commission);
    assert.deepEqual(g.events.map((e: { by: string }) => e.by), ['GUEST', 'SYSTEM']);
    assert.ok(!JSON.stringify(g).includes('actorId'));
    assert.deepEqual([g.cancelRefund, h.cancelRefund], [b.depositAmount, b.depositAmount]);
    await db.booking.update({ where: { id: b.id }, data: { checkIn: addDays(today(), 4) } });
    const soon = (await call('GET', `/bookings/${b.id}`, undefined, guest)).body.cancelRefund;
    assert.equal(soon, Math.floor(b.depositAmount / 2));
    const done = (await call('POST', `/bookings/${b.id}/actions`, { action: 'cancel', reason: 'Đổi lịch' }, guest)).body;
    assert.deepEqual([done.refundAmount, done.events.at(-1).reason, done.events.at(-1).by, done.cancelRefund], [soon, 'Đổi lịch', 'GUEST', undefined], 'số hoàn thật phải đúng số đã báo trước');
  });
  it('quá hạn cọc: trả lịch, tiền tới muộn được đưa vào hoàn', async () => {
    const b = (await book(guest, small, 50, 52)).body;
    const { body } = await call('POST', `/bookings/${b.id}/deposit`, {}, guest);
    await db.booking.update({ where: { id: b.id }, data: { holdExpiresAt: new Date(Date.now() - 1000) } });
    assert.equal((await book(guest2, small, 50, 52)).status, 201, 'chỗ quá hạn phải đặt lại được ngay');
    await app.get(BookingsService).expireHolds();
    const ref = body.url.split('/').pop();
    await assert.rejects(app.get(PaymentsService).settle(ref, true, b.depositAmount + 1), 'sai số tiền');
    await app.get(PaymentsService).settle(ref, true, b.depositAmount);
    const late = (await call('GET', `/bookings/${b.id}`, undefined, guest)).body;
    assert.deepEqual([late.status, late.refundAmount], ['REFUND_PENDING', b.depositAmount]);
  });
});

describe('hoa hồng', () => {
  const report = async () => (await call('GET', '/admin/commission', undefined, admin)).body;
  const hostRow = async () => (await report()).hosts.find((h: { email: string }) => h.email === 'host@test.vn');
  const finish = async (id: string) => {
    await pay(id, guest);
    await act(id, 'confirm', host);
    await db.booking.update({ where: { id }, data: { checkIn: addDays(today(), -1) } });
    await act(id, 'check_in', host);
    return (await act(id, 'complete', host)).body;
  };

  it('chỉ admin đặt được tỷ lệ, tỷ lệ sai bị từ chối', async () => {
    assert.equal((await call('GET', '/admin/commission', undefined, host)).status, 403);
    assert.equal((await call('PUT', '/admin/commission/rate', { percent: 5 }, host)).status, 403);
    assert.equal((await call('GET', '/host/earnings', undefined, guest)).status, 403);
    for (const percent of [-1, 51, 10.55, '10', null]) assert.equal((await call('PUT', '/admin/commission/rate', { percent }, admin)).status, 400, String(percent));
    assert.equal((await call('GET', '/admin/commission?month=2026-13', undefined, admin)).status, 400);
    assert.equal((await report()).defaultPercent, 10);
  });

  it('chốt tỷ lệ lúc đặt, ghi nhận khi hoàn thành, khách không thấy', async () => {
    const { id: hostId, totals: before } = await hostRow();
    await call('PUT', '/admin/commission/rate', { percent: 12.5 }, admin);
    const created = (await book(guest, villa, 60, 62)).body;
    assert.equal(JSON.stringify(created).toLowerCase().includes('commission'), false);
    assert.equal(created.keptAmount, undefined);
    // Đổi tỷ lệ sau khi đặt không ảnh hưởng đơn đã có
    await call('PUT', `/admin/commission/hosts/${hostId}`, { percent: 20 }, admin);
    const expected = Math.round(created.subtotal * 0.125);
    const seen = (await call('GET', `/bookings/${created.id}`, undefined, host)).body.commission;
    assert.deepEqual(seen, { percent: 12.5, amount: expected, net: created.total - expected, estimated: true, settled: false });
    assert.equal((await hostRow()).totals.commission, before.commission, 'đơn chưa xong thì chưa tính');
    const done = await finish(created.id);
    assert.equal(done.commission.estimated, false);
    const { totals } = await hostRow();
    assert.equal(totals.commission - before.commission, expected);
    assert.equal(totals.payable - before.payable, created.depositAmount - expected);
    const next = (await book(guest, villa, 64, 65)).body;
    assert.equal((await call('GET', `/bookings/${next.id}`, undefined, host)).body.commission.percent, 20, 'đơn mới dùng tỷ lệ riêng');
    await call('PUT', `/admin/commission/hosts/${hostId}`, { percent: null }, admin);
    assert.equal((await hostRow()).percent, 12.5);
  });

  it('hủy: hoàn đủ thì không thu, giữ lại cọc thì thu trên phần giữ lại', async () => {
    const before = (await hostRow()).totals;
    const full = (await book(guest, small, 70, 72)).body;
    await pay(full.id, guest);
    await act(full.id, 'cancel', guest);
    assert.equal((await hostRow()).totals.bookings, before.bookings);
    assert.equal((await call('GET', `/bookings/${full.id}`, undefined, host)).body.commission, undefined);
    for (const [from, part] of [[4, 0.5], [1, 1]] as const) {
      const was = (await hostRow()).totals;
      const b = (await book(guest, small, 74, 76)).body;
      await pay(b.id, guest);
      await db.booking.update({ where: { id: b.id }, data: { checkIn: addDays(today(), from) } });
      const c = (await act(b.id, 'cancel', guest)).body;
      const kept = b.depositAmount - c.refundAmount;
      assert.equal(c.refundAmount, b.depositAmount * (1 - part));
      const now = (await hostRow()).totals;
      assert.equal(now.revenue - was.revenue, kept);
      assert.equal(now.commission - was.commission, Math.round(kept * 0.125));
    }
  });

  it('đối soát đúng một lần, số tiền lệch thì từ chối, bỏ đánh dấu được', async () => {
    const row = await hostRow();
    const { month } = await report();
    const send = (payable: number, c = admin) => call('POST', '/admin/commission/settlements', { hostId: row.id, month, payable }, c);
    assert.ok(row.totals.unsettled > 1);
    assert.equal((await send(row.totals.unsettledPayable, host)).status, 403);
    assert.equal((await send(row.totals.unsettledPayable + 1)).status, 409);
    const both = await Promise.all([1, 2, 3].map(() => send(row.totals.unsettledPayable)));
    assert.deepEqual(both.map((r) => r.status).sort(), [201, 409, 409]);
    const after = (await hostRow()).totals;
    assert.deepEqual([after.unsettled, after.unsettledPayable, after.commission], [0, 0, row.totals.commission]);
    const mine = (await call('GET', '/host/earnings', undefined, host)).body;
    assert.deepEqual(mine.totals, after);
    assert.equal((await call('GET', '/host/earnings', undefined, host2)).body.totals.bookings, 0, 'chủ nhà khác không thấy');
    const id = both.find((r) => r.status === 201)!.body.id;
    assert.equal((await call('DELETE', `/admin/commission/settlements/${id}`, undefined, admin)).status, 204);
    assert.equal((await hostRow()).totals.unsettled, row.totals.unsettled);
    assert.equal((await call('DELETE', `/admin/commission/settlements/${id}`, undefined, admin)).status, 404, 'đã hủy thì không hủy lại');
    assert.ok((await db.settlement.findUniqueOrThrow({ where: { id } })).voidedAt, 'bản ghi cũ vẫn còn');
    const actions = (await call('GET', '/admin/logs', undefined, admin)).body.map((l: { action: string }) => l.action);
    for (const a of ['commission.default', 'commission.host', 'settlement.create', 'settlement.void']) assert.ok(actions.includes(a), a);
    assert.equal((await call('GET', '/admin/logs', undefined, host)).status, 403);
  });
});

describe('quảng cáo', () => {
  let pack: string;
  const buy = (c = host, propertyId = villa, packageId = pack) => call('POST', '/host/ads', { propertyId, packageId }, c);
  const open = async (id: string, c = host) => (await call('POST', `/host/ads/${id}/pay`, {}, c)).body.url.split('/').pop() as string;

  it('chỉ admin đặt giá gói, chỉ chủ căn mua được', async () => {
    const dto = { name: 'Nổi bật 10 ngày', days: 10, price: 200_000, active: true };
    assert.equal((await call('POST', '/admin/ad-packages', dto, host)).status, 403);
    for (const bad of [{ price: 0 }, { price: 199_999.5 }, { days: 0 }, { price: -5 }]) assert.equal((await call('POST', '/admin/ad-packages', { ...dto, ...bad }, admin)).status, 400);
    pack = (await call('POST', '/admin/ad-packages', dto, admin)).body.id;
    assert.equal((await buy(host2)).status, 404);
    assert.equal((await buy(guest)).status, 403);
    assert.equal((await call('POST', '/host/ads', { propertyId: villa, packageId: pack, price: 1 }, host)).status, 400, 'không nhận giá từ trình duyệt');
  });

  it('chỉ chạy sau khi trả tiền, giữ giá lúc mua, gắn nhãn mà không đổi điểm', async () => {
    const criteria = { groupType: 'friends', guests: 2 };
    const search = async (extra = {}) => (await call('POST', '/search', { criteria, ...extra }, admin)).body.items as { id: string; score: number; sponsored: boolean }[];
    const before = await search();
    const last = before.at(-1)!;
    const ad = (await buy(host, last.id)).body;
    await call('PUT', `/admin/ad-packages/${pack}`, { name: 'Nổi bật 10 ngày', days: 10, price: 500_000, active: true }, admin);
    const ref = await open(ad.id);
    assert.equal((await search()).some((i) => i.sponsored), false, 'chưa trả tiền thì chưa hiện');
    assert.equal((await call('GET', `/payments/mock/${ref}`, undefined, host2)).status, 404);
    assert.equal((await call('GET', `/payments/mock/${ref}`, undefined, host)).body.amount, 200_000);
    await call('POST', `/payments/mock/${ref}`, { success: true }, host);
    const after = await search();
    assert.deepEqual([after[0]!.id, after[0]!.sponsored, after[0]!.score], [last.id, true, last.score]);
    assert.equal(after.length, before.length);
    assert.deepEqual((await search({ ads: false })).map((i) => i.id), before.map((i) => i.id));
    assert.equal((await call('POST', `/host/ads/${ad.id}/pay`, {}, host)).status, 409);
    assert.equal((await call('GET', '/host/ads', undefined, host2)).body.length, 0);
  });

  it('hai gói cùng căn nối tiếp nhau, dừng thì hoàn theo ngày còn lại và chỉ một lần', async () => {
    const ids = [(await buy()).body.id, (await buy()).body.id] as string[];
    const refs = await Promise.all(ids.map((id) => open(id)));
    await Promise.all(refs.map((ref) => call('POST', `/payments/mock/${ref}`, { success: true }, host)));
    const [a, b] = await db.adOrder.findMany({ where: { id: { in: ids } }, orderBy: { startAt: 'asc' } });
    assert.equal(a!.endAt!.getTime(), b!.startAt!.getTime());
    assert.equal((await call('POST', `/admin/ads/${a!.id}/stop`, {}, host)).status, 403);
    const stops = await Promise.all([1, 2].map(() => call('POST', `/admin/ads/${a!.id}/stop`, {}, admin)));
    assert.deepEqual(stops.map((r) => r.status).sort(), [200, 409]);
    assert.equal(stops.find((r) => r.status === 200)!.body.refundAmount, 450_000, 'đang chạy ngày đầu: còn 9 ngày trọn');
    assert.equal((await call('POST', `/admin/ads/${b!.id}/stop`, {}, admin)).body.refundAmount, 500_000, 'chưa chạy: hoàn đủ');
  });

  it('CSDL chặn sửa xóa sổ giao dịch và nhật ký', async () => {
    const p = await db.payment.findFirstOrThrow({ where: { status: 'SUCCEEDED', kind: 'AD' } });
    await assert.rejects(db.payment.update({ where: { id: p.id }, data: { amount: 1 } }));
    await assert.rejects(db.payment.update({ where: { id: p.id }, data: { status: 'FAILED' } }));
    await assert.rejects(db.payment.delete({ where: { id: p.id } }));
    await assert.rejects(db.auditLog.deleteMany({}));
    await assert.rejects(db.auditLog.updateMany({ data: { action: 'x' } }));
  });

  it('VNPay: chữ ký giả, sai tiền, sai mã và thông báo trùng', async () => {
    const service = app.get(PaymentsService) as unknown as { provider: unknown };
    const mock = service.provider;
    const vnpay = new VnpayProvider({ tmnCode: 'TESTCODE', secret: 'khoa-chi-dung-trong-kiem-thu', url: 'https://cong.test/pay', returnUrl: 'https://web.test/payment/result' });
    service.provider = vnpay;
    try {
      const ad = (await buy()).body;
      const url = new URL((await call('POST', `/host/ads/${ad.id}/pay`, {}, host)).body.url);
      const { vnp_SecureHash: sent, ...asked } = Object.fromEntries(url.searchParams);
      assert.equal(vnpay.sign(asked), sent);
      assert.equal(asked.vnp_Amount, '50000000');
      assert.match(asked.vnp_TxnRef!, /^[0-9a-f]{32}$/);
      const result = { vnp_TmnCode: 'TESTCODE', vnp_Amount: '50000000', vnp_TxnRef: asked.vnp_TxnRef!, vnp_OrderInfo: asked.vnp_OrderInfo!, vnp_ResponseCode: '00', vnp_TransactionStatus: '00', vnp_TransactionNo: '14226112', vnp_BankCode: 'NCB' };
      const ipn = async (data: Record<string, string>, hash = vnpay.sign(data)) => (await call('GET', `/payments/vnpay/ipn?${new URLSearchParams({ ...data, vnp_SecureHash: hash })}`)).body.RspCode;
      const status = async () => (await db.adOrder.findUniqueOrThrow({ where: { id: ad.id } })).status;
      assert.equal(await ipn(result, 'a'.repeat(128)), '97');
      assert.equal(await ipn(result, ''), '97');
      assert.equal(await ipn({ ...result, vnp_Amount: '100' }, vnpay.sign(result)), '97', 'sửa số tiền sau khi ký');
      assert.equal(await ipn({ ...result, vnp_TmnCode: 'KHACWEB1' }), '97');
      assert.equal(await ipn({ ...result, vnp_Amount: '100' }), '04');
      assert.equal(await ipn({ ...result, vnp_TxnRef: 'khongco' }), '01');
      assert.equal(await status(), 'PENDING');
      const many = await Promise.all(Array.from({ length: 5 }, () => ipn(result)));
      assert.deepEqual(many.sort(), ['00', '02', '02', '02', '02']);
      assert.equal(await status(), 'ACTIVE');
      assert.equal(await db.payment.count({ where: { adOrderId: ad.id, status: 'SUCCEEDED' } }), 1);
      assert.equal((await call('GET', `/payments/vnpay/return?${new URLSearchParams({ ...result, vnp_SecureHash: 'b'.repeat(128) })}`)).status, 400);
      const back = (await call('GET', `/payments/vnpay/return?${new URLSearchParams({ ...result, vnp_SecureHash: vnpay.sign(result) })}`)).body;
      assert.deepEqual([back.status, back.adOrderId], ['SUCCEEDED', ad.id]);
      assert.equal((await call('POST', `/payments/mock/${asked.vnp_TxnRef}`, { success: true }, host)).status, 404, 'cổng giả lập không đụng được giao dịch VNPay');
      const only = (await buy()).body;
      const ref = new URL((await call('POST', `/host/ads/${only.id}/pay`, {}, host)).body.url).searchParams.get('vnp_TxnRef')!;
      assert.equal(await ipn({ ...result, vnp_TxnRef: ref, vnp_TransactionStatus: '02' }), '00');
      assert.equal((await db.adOrder.findUniqueOrThrow({ where: { id: only.id } })).status, 'PENDING', 'giao dịch lỗi thì không chạy quảng cáo');
    } finally {
      service.provider = mock;
    }
    assert.equal((await call('GET', '/payments/vnpay/ipn')).status, 404, 'không bật VNPay thì không có đường vào');
  });

  it('sổ tháng khớp với từng giao dịch', async () => {
    const { totals } = (await call('GET', '/admin/payments', undefined, admin)).body;
    const all = await db.payment.findMany({ where: { status: { in: ['SUCCEEDED', 'NEEDS_REFUND'] } } });
    const of = (k: string) => all.filter((p) => p.kind === k).reduce((n, p) => n + p.amount, 0);
    assert.deepEqual(totals, { deposits: of('DEPOSIT'), ads: of('AD'), refunds: of('REFUND'), net: of('DEPOSIT') + of('AD') - of('REFUND') });
    assert.equal((await call('GET', '/admin/payments', undefined, host)).status, 403);
  });
});

describe('quản trị dữ liệu căn', () => {
  const home = { title: 'Nhà Thêm Từ Quản Trị', description: 'Mô tả đủ dài để không bị coi là ngắn, gồm ba phòng ngủ và sân vườn rộng.', type: 'HOMESTAY', address: 'Số 9 đường thử', city: 'da lat', latitude: 11.95, longitude: 108.45, bedrooms: 3, beds: 4, bathrooms: 2, maxGuests: 6, areaM2: 120, basePrice: 1_200_000, cleaningFee: 0, depositPercent: 30, amenities: ['wifi'], media: [] };
  const send = async (path: string, name: string, bytes: Uint8Array, fields: Record<string, string> = {}, cookie = admin) => {
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.set(k, v);
    form.set('file', new Blob([bytes as Uint8Array<ArrayBuffer>]), name);
    const res = await fetch(`${base}/api${path}`, { method: 'POST', headers: { cookie }, body: form });
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return { status: res.status, body: (await res.json()) as any };
  };
  const get = async (path: string, cookie = admin) => { const res = await fetch(`${base}/api${path}`, { headers: { cookie } }); return { status: res.status, bytes: new Uint8Array(await res.arrayBuffer()), type: res.headers.get('content-type') }; };
  const sheet = (rows: (string | number | null)[][]) => writeXlsx([{ name: 'Căn nhà', widths: [], rows: [COLUMNS.map((c) => c.label), ...rows] }]);
  const row = (v: Partial<Record<Key, string | number>>) => COLUMNS.map((c) => v[c.key] ?? null);
  const good = { title: 'Villa Nhập Từ Excel', type: 'Villa', hostEmail: 'host@test.vn', city: 'Vung Tau', address: '5 Thùy Vân', point: '10.34, 107.09', bedrooms: 5, beds: 8, bathrooms: 4, maxGuests: 16, areaM2: 300, basePrice: '4.500.000', amenities: 'Bể bơi, Hàng rào, cổng riêng', description: 'Căn villa sát biển, có hồ bơi riêng, bếp rộng và sân nướng cho cả đoàn.', images: 'https://example.com/1.jpg\nhttps://example.com/2.jpg' };
  let added: string;

  it('chỉ quản trị viên vào được', async () => {
    for (const path of ['/admin/properties', '/admin/hosts', '/admin/amenities', '/admin/rules/health', '/admin/import/template', '/admin/import/export']) for (const who of [guest, host]) assert.equal((await get(path, who)).status, 403, path);
    assert.equal((await send('/admin/import/preview', 'a.xlsx', sheet([row(good)]), {}, host)).status, 403);
    assert.equal((await send('/uploads', 'a.jpg', Uint8Array.from([0xff, 0xd8]), {}, guest)).status, 403);
  });
  it('thêm căn hộ chủ nhà, thành phố được viết lại cho đúng, có nhật ký', async () => {
    const hosts = (await call('GET', '/admin/hosts', undefined, admin)).body;
    const hostId = hosts.find((h: { email: string }) => h.email === 'host2@test.vn').id;
    assert.equal((await call('POST', '/admin/properties', { ...home, hostId: '00000000-0000-4000-8000-000000000000', publish: true }, admin)).status, 400);
    const r = await call('POST', '/admin/properties', { ...home, hostId, publish: true }, admin);
    assert.equal(r.status, 201, JSON.stringify(r.body));
    added = r.body.id;
    assert.deepEqual([r.body.city, r.body.status, r.body.hostId, r.body.issues], ['Đà Lạt', 'APPROVED', hostId, ['Chưa có ảnh']]);
    assert.equal(await db.auditLog.count({ where: { action: 'property.create', target: home.title } }), 1);
    const bad = await call('POST', '/admin/properties', { ...home, hostId, publish: true, bedrooms: 0, basePrice: 1000 }, admin);
    assert.equal(bad.status, 400);
    assert.deepEqual(bad.body.message, ['Phòng ngủ: cần số nguyên từ 1 đến 30', 'Giá ngày thường: cần số nguyên từ 50.000 đến 30.000.000']);
  });
  it('tìm không dấu, lọc, đếm theo trạng thái', async () => {
    const list = async (q: string) => (await call('GET', `/admin/properties?${q}`, undefined, admin)).body;
    assert.deepEqual((await list('q=nha%20them%20host2')).items.map((i: { id: string }) => i.id), [added]);
    const all = await list('');
    assert.equal(all.counts.all, all.total);
    assert.equal(all.counts.all, all.counts.PENDING + all.counts.APPROVED + all.counts.REJECTED + all.counts.HIDDEN);
    assert.ok((await list('issue=1')).items.every((i: { issues: string[] }) => i.issues.length > 0));
    assert.equal((await list('status=REJECTED')).total, all.counts.REJECTED);
    assert.equal((await call('GET', '/admin/properties?sort=xyz', undefined, admin)).status, 400);
  });
  it('tải ảnh: mã hóa lại, thu nhỏ, bỏ vị trí chụp; từ chối tệp không phải ảnh', async () => {
    const photo = await sharp({ create: { width: 3000, height: 1500, channels: 3, background: '#40e0d0' } }).withExif({ IFD3: { GPSLatitude: '11/1 56/1 0/1' } }).jpeg().toBuffer();
    assert.ok((await sharp(photo).metadata()).exif, 'ảnh gốc phải có thông tin ẩn');
    const r = await send('/uploads', 'anh.jpg', photo, {}, host);
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.deepEqual([r.body.width, r.body.height, r.body.note], [2000, 1000, '']);
    const back = await get(r.body.url.replace('/api', ''), guest);
    assert.equal(back.type, 'image/webp');
    assert.equal((await sharp(Buffer.from(back.bytes)).metadata()).exif, undefined);
    assert.match((await send('/uploads', 'anh.jpg', await sharp({ create: { width: 1200, height: 900, channels: 3, background: 'red' } }).png().toBuffer(), { kind: 'PANORAMA' })).body.note, /gấp đôi/);
    for (const [name, bytes, want] of [['a.jpg', Buffer.from('<svg onload="alert(1)"/>'), /không phải ảnh/], ['a.jpg', Buffer.from([0xff, 0xd8, 0xff, 0, 0]), /Không đọc được/], ['a.heic', Buffer.from('\0\0\0\x18ftypheic'), /HEIC/]] as const) {
      const bad = await send('/uploads', name, bytes);
      assert.equal(bad.status, 400);
      assert.match(bad.body.message, want);
    }
    assert.equal((await send('/uploads', 'to.jpg', Buffer.alloc(21 * 1024 * 1024, 0xff))).status, 413);
    assert.equal((await call('PATCH', `/properties/${added}`, { media: [{ kind: 'IMAGE', url: r.body.url }] }, host2)).status, 200);
    assert.equal((await call('PATCH', `/properties/${added}`, { media: [{ kind: 'IMAGE', url: '/api/uploads/../../.env' }] }, host2)).status, 400);
  });
  it('tệp mẫu đọc lại được và đủ cột', async () => {
    const t = await get('/admin/import/template');
    assert.match(t.type!, /spreadsheetml/);
    assert.deepEqual(readXlsx(t.bytes)[0], COLUMNS.map((c) => c.label));
    assert.match((await send('/admin/import/preview', 'mau.xlsx', t.bytes)).body.message, /chưa có dòng dữ liệu/);
  });
  it('nhập từ Excel: xem trước báo lỗi từng dòng, nhập, nhập lại không bị trùng', async () => {
    const file = sheet([row(good), row({ ...good, title: 'Căn Lỗi', bedrooms: 0, hostEmail: 'khongco@test.vn', amenities: 'Sân golf', point: '107.09, 10.34' }), row({ ...good }), row({ title: 'Thiếu nhiều cột' })]);
    const before = await db.property.count();
    const p = (await send('/admin/import/preview', 'can.xlsx', file)).body;
    assert.deepEqual(p.totals, { create: 1, update: 0, same: 0, skip: 1, error: 2 });
    assert.deepEqual(p.rows.map((r: { line: number; action: string }) => [r.line, r.action]), [[2, 'create'], [3, 'error'], [4, 'skip'], [5, 'error']]);
    const wrong = p.rows[1].problems.join(' ');
    for (const w of [/Phòng ngủ: cần số nguyên từ 1/, /khongco@test\.vn/, /Sân golf/, /đảo/]) assert.match(wrong, w);
    assert.match(p.rows[3].problems[0], /Còn thiếu: Loại nhà, Email chủ nhà/);
    assert.equal(await db.property.count(), before, 'xem trước không được ghi gì');
    const digest = p.digest;
    assert.equal((await send('/admin/import/commit', 'can.xlsx', file, { digest, skipErrors: 'false', publish: 'true' })).status, 400);
    assert.equal((await send('/admin/import/commit', 'can.xlsx', file, { digest: '0'.repeat(64), skipErrors: 'true', publish: 'true' })).status, 409);
    assert.equal(await db.property.count(), before);
    const done = await send('/admin/import/commit', 'căn nhà.xlsx', file, { digest, skipErrors: 'true', publish: 'true' });
    assert.deepEqual([done.status, done.body], [200, { created: 1, updated: 0, skipped: 1, failed: 2 }]);
    const made = await db.property.findFirstOrThrow({ where: { title: good.title }, include: { amenities: true, media: { orderBy: { sort: 'asc' } } } });
    assert.deepEqual([made.city, made.basePrice, made.weekendPrice, made.cleaningFee, made.depositPercent, made.status, made.isSample], ['Vũng Tàu', 4_500_000, null, 0, 30, 'APPROVED', false]);
    assert.deepEqual([made.amenities.map((a) => a.amenityCode).sort(), made.media.map((m) => m.url)], [['fence', 'pool'], ['https://example.com/1.jpg', 'https://example.com/2.jpg']]);
    assert.equal(await db.auditLog.count({ where: { action: 'property.import', target: 'căn nhà.xlsx' } }), 1);
    assert.deepEqual((await send('/admin/import/preview', 'can.xlsx', file)).body.totals, { create: 0, update: 0, same: 0, skip: 2, error: 2 });
    assert.ok((await call('POST', '/search', { criteria: { city: 'Vũng Tàu', amenities: ['pool'] } })).body.items.some((i: { id: string }) => i.id === made.id), 'căn vừa nhập phải tìm thấy ngay');
  });
  it('để trống diện tích: thêm tay, nhập Excel, tìm kiếm và bỏ diện tích cũ', async () => {
    const { areaM2: _a, ...noArea } = home;
    const hostId = (await db.user.findUniqueOrThrow({ where: { email: 'host2@test.vn' } })).id;
    const byHand = await call('POST', '/admin/properties', { ...noArea, title: 'Nhà Không Rõ Diện Tích', hostId, publish: true }, admin);
    assert.deepEqual([byHand.status, byHand.body.areaM2, byHand.body.issues], [201, null, ['Chưa có ảnh']], JSON.stringify(byHand.body));
    assert.equal((await call('PATCH', `/properties/${byHand.body.id}`, { areaM2: 5 }, host2)).status, 400);
    assert.equal((await call('PATCH', `/properties/${byHand.body.id}`, { areaM2: 90 }, host2)).body.areaM2, 90);
    assert.equal((await call('PATCH', `/properties/${byHand.body.id}`, { areaM2: null }, host2)).body.areaM2, null);
    const load = async (cells: Partial<Record<Key, string | number>>) => {
      const file = sheet([row(cells)]);
      const p = (await send('/admin/import/preview', 'x.xlsx', file)).body;
      assert.equal(p.totals.error, 0, JSON.stringify(p.rows));
      await send('/admin/import/commit', 'x.xlsx', file, { digest: p.digest, skipErrors: 'false', publish: 'true' });
      return p.rows[0];
    };
    const { areaM2: _b, ...blank } = good;
    assert.deepEqual((await load({ ...blank, title: 'Villa Thiếu Diện Tích' })).warnings, []);
    const made = await db.property.findFirstOrThrow({ where: { title: 'Villa Thiếu Diện Tích' } });
    assert.equal(made.areaM2, null);
    const found = (await call('POST', '/search', { criteria: { city: 'Vũng Tàu', guests: 12 } })).body.items.find((i: { id: string }) => i.id === made.id);
    assert.equal(found.areaM2, null);
    assert.deepEqual((await load({ id: made.id, areaM2: 250 })).changes, [{ label: 'Diện tích (m²)', from: 'không có', to: '250' }]);
    assert.deepEqual((await load({ id: made.id, areaM2: 'không' })).changes, [{ label: 'Diện tích (m²)', from: '250', to: 'không có' }]);
    assert.equal((await db.property.findUniqueOrThrow({ where: { id: made.id } })).areaM2, null);
    await db.property.deleteMany({ where: { id: { in: [made.id, byHand.body.id] } } });
  });
  it('liên kết Google Maps: lưu, bỏ, chặn trang khác, nhập Excel', async () => {
    const hostId = (await db.user.findUniqueOrThrow({ where: { email: 'host2@test.vn' } })).id;
    const p = (await call('POST', '/admin/properties', { ...home, title: 'Nhà Có Liên Kết', hostId, publish: true, mapUrl: 'Nhà\nhttps://maps.app.goo.gl/Abc1' }, admin)).body;
    assert.equal(p.mapUrl, 'https://maps.app.goo.gl/Abc1');
    assert.equal((await call('GET', `/properties/${p.id}`)).body.mapUrl, p.mapUrl);
    const bad = await call('PATCH', `/properties/${p.id}`, { mapUrl: 'https://evil.com/maps/place/x' }, host2);
    assert.equal(bad.status, 400);
    assert.match(JSON.stringify(bad.body), /Liên kết Google Maps: chỉ nhận/);
    assert.equal((await call('PATCH', `/properties/${p.id}`, { title: 'Nhà Có Liên Kết 2' }, host2)).body.mapUrl, p.mapUrl);
    assert.equal((await call('PATCH', `/properties/${p.id}`, { mapUrl: '' }, host2)).body.mapUrl, null);
    const see = async (mapUrl: string) => (await send('/admin/import/preview', 'x.xlsx', sheet([row({ id: p.id, mapUrl })]))).body.rows[0];
    assert.deepEqual((await see('https://goo.gl/maps/x1')).changes, [{ label: 'Liên kết Google Maps', from: 'không có', to: 'https://goo.gl/maps/x1' }]);
    assert.equal((await see('https://evil.com')).action, 'error');
    await db.property.delete({ where: { id: p.id } });
  });
  it('xuất ra, sửa rồi nhập lại chỉ đổi đúng chỗ đã sửa', async () => {
    const rows = readXlsx((await get('/admin/import/export')).bytes);
    const col = (k: Key) => COLUMNS.findIndex((c) => c.key === k);
    const same = (await send('/admin/import/preview', 'x.xlsx', writeXlsx([{ name: 'a', widths: [], rows }]))).body;
    assert.equal(same.totals.same, rows.length - 1, 'tệp vừa xuất, chưa sửa, không được báo thay đổi: ' + JSON.stringify(same.rows.filter((r: { action: string }) => r.action !== 'same')));
    const mine = rows.find((r) => r[col('title')] === good.title)!;
    const edit = COLUMNS.map((c) => (c.key === 'id' ? mine[col('id')]! : c.key === 'weekendPrice' ? '5.500.000' : c.key === 'amenities' ? 'Bể bơi, BBQ' : null));
    const file = sheet([edit]);
    const p = (await send('/admin/import/preview', 'x.xlsx', file)).body;
    assert.deepEqual(p.rows[0].changes.map((c: { label: string }) => c.label), ['Giá cuối tuần', 'Tiện ích']);
    // Có người sửa căn này sau khi xem trước thì phải dừng
    await db.property.update({ where: { id: mine[col('id')]! }, data: { areaM2: 301 } });
    assert.equal((await send('/admin/import/commit', 'x.xlsx', file, { digest: p.digest, skipErrors: 'false', publish: 'false' })).status, 409);
    const again = (await send('/admin/import/preview', 'x.xlsx', file)).body;
    assert.deepEqual((await send('/admin/import/commit', 'x.xlsx', file, { digest: again.digest, skipErrors: 'false', publish: 'false' })).body, { created: 0, updated: 1, skipped: 0, failed: 0 });
    const now = await db.property.findUniqueOrThrow({ where: { id: mine[col('id')]! }, include: { amenities: true, media: true } });
    assert.deepEqual([now.weekendPrice, now.basePrice, now.title, now.status, now.media.length, now.amenities.map((a) => a.amenityCode).sort()], [5_500_000, 4_500_000, good.title, 'APPROVED', 2, ['bbq', 'pool']]);
    assert.match((await send('/admin/import/preview', 'x.xlsx', sheet([row({ id: mine[col('id')]!, hostEmail: 'host2@test.vn' })]))).body.rows[0].problems[0], /Không đổi được chủ nhà/);
  });
  it('nhập 2000 dòng trong vài giây, quá thì từ chối', async () => {
    const many = (n: number) => sheet(Array.from({ length: n }, (_, i) => row({ ...good, title: `Căn Số ${i}`, city: 'Quy Nhơn' })));
    assert.match((await send('/admin/import/preview', 'x.xlsx', many(2001))).body.message, /tối đa 2.000 dòng/);
    const file = many(2000), start = Date.now();
    const p = (await send('/admin/import/preview', 'x.xlsx', file)).body;
    assert.equal(p.totals.create, 2000);
    assert.equal((await send('/admin/import/commit', 'x.xlsx', file, { digest: p.digest, skipErrors: 'false', publish: 'true' })).body.created, 2000);
    const imported = Date.now() - start;
    const t = Date.now();
    const found = (await call('POST', '/search', { criteria: { groupType: 'family', guests: 8, children: 2 } })).body;
    const searched = Date.now() - t;
    assert.ok(found.total >= 2000);
    console.log(`    nhập 2000 căn ${imported} ms, tìm trên ${found.total} căn ${searched} ms`);
    assert.ok(imported < 20_000 && searched < 2000);
    await db.property.deleteMany({ where: { city: 'Quy Nhơn' } });
  });
  it('ẩn và hiện lại căn mẫu, không đụng căn thật', async () => {
    await db.property.update({ where: { id: added }, data: { isSample: true } });
    const real = await db.property.count({ where: { isSample: false, status: 'APPROVED' } });
    assert.equal((await call('POST', '/admin/sample', { visible: false }, admin)).body.count, 1);
    assert.equal((await call('GET', `/properties/${added}`)).status, 404);
    assert.equal((await call('POST', '/admin/sample', { visible: true }, admin)).body.count, 1);
    assert.equal((await call('GET', `/properties/${added}`)).status, 200);
    assert.equal(await db.property.count({ where: { isSample: false, status: 'APPROVED' } }), real);
  });
  it('đọc tọa độ dán từ Google Maps, tổng quan đếm đúng', async () => {
    assert.deepEqual((await call('POST', '/home-form/point', { text: 'https://www.google.com/maps/@11.94,108.45,17z' }, host)).body, { latitude: 11.94, longitude: 108.45 });
    assert.equal((await call('POST', '/home-form/point', { text: 'Đà Lạt' }, host)).status, 400);
    assert.equal((await call('POST', '/home-form/point', { text: '11, 108' }, guest)).status, 403);
    const o = (await call('GET', '/admin/overview', undefined, admin)).body;
    assert.deepEqual([o.pending, o.visible, o.refunds, o.extra, o.confirm, o.rules.warnings, o.rules.failed], [await db.property.count({ where: { status: 'PENDING' } }), await db.property.count({ where: { status: 'APPROVED' } }), await db.booking.count({ where: { status: 'REFUND_PENDING' } }), await db.payment.count({ where: { status: 'NEEDS_REFUND' } }), await db.booking.count({ where: { status: 'DEPOSIT_PAID' } }), 0, 0]);
    assert.equal(o.unsettled, await db.booking.count({ where: { earnedAt: { not: null }, settlementId: null } }));
    assert.equal((await call('GET', '/admin/overview', undefined, host)).status, 403);
  });
  it('ẩn, hiện, xóa hẳn nhiều căn; căn đã có đơn thì giữ lại', async () => {
    const hostId = (await db.user.findUniqueOrThrow({ where: { email: 'host2@test.vn' } })).id;
    const add = async (title: string, extra = {}) => (await call('POST', '/admin/properties', { ...home, title, hostId, publish: true, ...extra }, admin)).body.id as string;
    const photo = (await send('/uploads', 'a.png', await sharp({ create: { width: 1200, height: 900, channels: 3, background: 'red' } }).png().toBuffer())).body.url as string;
    const shared = (await send('/uploads', 'b.png', await sharp({ create: { width: 1200, height: 900, channels: 3, background: 'blue' } }).png().toBuffer())).body.url as string;
    const a = await add('Căn Xóa Một', { media: [{ kind: 'IMAGE', url: photo }, { kind: 'IMAGE', url: shared }] }), b = await add('Căn Xóa Hai'), keep = await add('Căn Giữ Ảnh', { media: [{ kind: 'IMAGE', url: shared }] });
    const bulk = (ids: string[], action: string, cookie = admin) => call('POST', '/admin/properties/bulk', { ids, action }, cookie);
    assert.equal((await bulk([a], 'DELETE', host2)).status, 403);
    assert.equal((await bulk([], 'DELETE')).status, 400);
    assert.equal((await bulk([a], 'DROP')).status, 400);
    assert.deepEqual((await bulk([a, b], 'HIDDEN')).body, { found: 2, done: 2, kept: [] });
    assert.deepEqual((await bulk([a, b, keep], 'HIDDEN')).body, { found: 3, done: 1, kept: [] }, 'căn đã ẩn không ghi nhật ký lần nữa');
    const bookings = await db.booking.count({ where: { propertyId: villa } }), payments = await db.payment.count();
    assert.ok(bookings > 0);
    assert.equal((await call('POST', `/properties/${a}/blocks`, { startDate: day(5), endDate: day(7) }, host2)).status, 201);
    const r = (await bulk([a, b, villa], 'DELETE')).body;
    assert.deepEqual([r.found, r.done, r.kept.map((k: { id: string; bookings: number }) => [k.id, k.bookings])], [3, 2, [[villa, bookings]]]);
    assert.equal(await db.property.count({ where: { id: { in: [a, b] } } }), 0);
    assert.deepEqual([await db.property.count({ where: { id: villa } }), await db.booking.count({ where: { propertyId: villa } }), await db.payment.count()], [1, bookings, payments]);
    assert.equal(await db.auditLog.count({ where: { action: 'property.delete', target: { startsWith: 'Căn Xóa' } } }), 2);
    assert.equal((await get(photo.replace('/api', ''), guest)).status, 404, 'ảnh của căn đã xóa phải được dọn');
    assert.equal((await get(shared.replace('/api', ''), guest)).status, 200, 'ảnh căn khác còn dùng phải giữ lại');
    assert.deepEqual((await bulk([a], 'DELETE')).body, { found: 0, done: 0, kept: [] });
    // Đặt phòng đúng lúc đang xóa: hoặc xóa được, hoặc có đơn, không bao giờ cả hai
    await bulk([keep], 'APPROVED');
    const [gone, ...booked] = await Promise.all([bulk([keep], 'DELETE'), ...Array.from({ length: 6 }, () => book(guest2, keep, 300, 302))]);
    const won = booked.filter((r) => r.status === 201).length;
    assert.deepEqual([won, gone!.body.done], won ? [1, 0] : [0, 1], JSON.stringify(booked.map((r) => r.body)));
    assert.ok(booked.every((r) => [201, 404, 409].includes(r.status)), booked.map((r) => r.status).join());
    await db.booking.deleteMany({ where: { propertyId: keep } });
    await db.property.deleteMany({ where: { id: keep } });
  });
  it('tiện ích: thêm, sửa, chỉ xóa được khi không ai dùng', async () => {
    const a = await call('POST', '/admin/amenities', { name: 'Lò sưởi', group: 'Trong nhà' }, admin);
    assert.deepEqual([a.status, a.body.code], [201, 'lo_suoi']);
    assert.equal((await call('POST', '/admin/amenities', { name: 'lo  suoi', group: 'Khác nhé' }, admin)).status, 409);
    assert.equal((await call('PATCH', '/admin/amenities/lo_suoi', { name: 'Lò sưởi củi', group: 'Trong nhà' }, admin)).body.name, 'Lò sưởi củi');
    assert.equal((await call('DELETE', '/admin/amenities/lo_suoi', undefined, admin)).status, 204);
    const used = await call('DELETE', '/admin/amenities/kitchen', undefined, admin);
    assert.equal(used.status, 400);
    assert.match(used.body.message, /căn và luật R36/);
  });
  it('thêm chủ nhà, đăng nhập được bằng tài khoản đó', async () => {
    const dto = { email: 'ChuNhaMoi@Test.vn', fullName: 'Chủ Nhà Mới', password: 'matkhau-tam' };
    assert.equal((await call('POST', '/admin/hosts', dto, admin)).status, 201);
    assert.equal((await call('POST', '/admin/hosts', dto, admin)).status, 409);
    assert.equal((await call('POST', '/auth/login', { email: 'chunhamoi@test.vn', password: 'matkhau-tam' })).body.user.role, 'HOST');
  });
  it('sửa và xóa chủ nhà: chỉ xóa được tài khoản chưa có gì', async () => {
    const list = async () => (await call('GET', '/admin/hosts', undefined, admin)).body as { id: string; email: string; fullName: string; phone: string | null }[];
    const of = async (email: string) => (await list()).find((h) => h.email === email)!;
    const fresh = await of('chunhamoi@test.vn');
    assert.equal((await call('PATCH', `/admin/hosts/${fresh.id}`, { fullName: 'Chủ Nhà Đã Sửa', email: 'SuaRoi@Test.vn', phone: '0900000001' }, admin)).status, 200);
    assert.deepEqual([(await of('suaroi@test.vn')).fullName, (await of('suaroi@test.vn')).phone], ['Chủ Nhà Đã Sửa', '0900000001']);
    assert.equal((await call('POST', '/auth/login', { email: 'suaroi@test.vn', password: 'matkhau-tam' })).status, 200);
    assert.equal((await call('PATCH', `/admin/hosts/${fresh.id}`, { fullName: 'Chủ Nhà Đã Sửa', email: 'host@test.vn' }, admin)).status, 409);
    assert.equal((await call('PATCH', `/admin/hosts/${fresh.id}`, { fullName: 'X', email: 'sai' }, admin)).status, 400);
    const adminId = (await db.user.findUniqueOrThrow({ where: { email: 'admin@test.vn' } })).id;
    assert.equal((await call('DELETE', `/admin/hosts/${adminId}`, undefined, admin)).status, 404, 'không đụng tới tài khoản không phải chủ nhà');
    const busy = await call('DELETE', `/admin/hosts/${(await of('host@test.vn')).id}`, undefined, admin);
    assert.equal(busy.status, 400);
    assert.match(busy.body.message, /đang có \d+ căn/);
    assert.equal((await call('DELETE', `/admin/hosts/${fresh.id}`, undefined, host)).status, 403);
    assert.equal((await call('DELETE', `/admin/hosts/${fresh.id}`, undefined, admin)).status, 204);
    assert.equal(await of('suaroi@test.vn'), undefined);
  });
  it('biểu mẫu và Excel cùng một quy tắc trùng tên; nhật ký ghi rõ đã đổi gì', async () => {
    const hostId = (await db.user.findUniqueOrThrow({ where: { email: 'host2@test.vn' } })).id;
    const a = (await call('POST', '/admin/properties', { ...home, title: 'Nhà Quy Tắc Một', hostId, publish: true }, admin)).body.id, b = (await call('POST', '/admin/properties', { ...home, title: 'Nhà Quy Tắc Hai', hostId, publish: true }, admin)).body.id;
    const twin = await call('POST', '/admin/properties', { ...home, title: 'nha quy tac MOT', city: 'Đà Lạt', hostId, publish: true }, admin);
    assert.equal(twin.status, 409);
    assert.match(twin.body.message, /^Tên căn: đã có căn cùng tên/);
    assert.equal((await call('POST', '/admin/properties', { ...home, title: 'Nhà Quy Tắc Một', city: 'Huế', hostId, publish: true }, admin)).status, 201);
    assert.equal((await call('PATCH', `/properties/${b}`, { title: 'Nhà Quy Tắc Một' }, admin)).status, 409);
    assert.equal((await call('PATCH', `/properties/${b}`, { title: 'NHÀ QUY TẮC HAI' }, admin)).status, 200, 'viết hoa lại tên của chính nó');
    const p = (await send('/admin/import/preview', 'x.xlsx', sheet([row({ id: b, title: 'Nhà Quy Tắc Một' })]))).body;
    assert.match(p.rows[0].problems[0], /đã có căn cùng tên/);
    assert.equal((await call('PATCH', `/properties/${a}`, { basePrice: 1_350_000, weekendPrice: 1_500_000 }, admin)).status, 200);
    assert.equal((await call('PATCH', `/properties/${a}`, { basePrice: 1_350_000 }, admin)).status, 200);
    const logs = await db.auditLog.findMany({ where: { action: 'property.update', target: 'Nhà Quy Tắc Một' } });
    assert.deepEqual(logs.map((l) => l.detail), [{ changed: 'Giá ngày thường từ 1.200.000 thành 1.350.000; Giá cuối tuần từ trống thành 1.500.000' }]);
    assert.equal((await call('PATCH', `/properties/${a}`, { basePrice: 10 }, admin)).status, 400);
    await db.property.deleteMany({ where: { title: { in: ['Nhà Quy Tắc Một', 'NHÀ QUY TẮC HAI'] } } });
  });
  it('hệ chuyên gia tự kiểm tra: bộ luật gốc sạch, luật lỗi bị chỉ ra', async () => {
    const h = (await call('GET', '/admin/rules/health', undefined, admin)).body;
    assert.deepEqual(h.warnings, []);
    assert.ok(h.scenarios.length >= 9 && h.scenarios.every((s: { ok: boolean }) => s.ok));
    assert.ok(h.scenarios[0].real.total > 0);
    await db.rule.create({ data: { code: 'R99', name: 'Luật hỏng', kind: 'SOFT', salience: 1, conditions: { all: [{ fact: 'khongCo', op: 'eq', value: 1 }] }, actions: [{ type: 'prefer', field: 'amenities', op: 'includes', value: 'san_golf', weight: 5, because: 'x' }] } });
    const bad = (await call('GET', '/admin/rules/health', undefined, admin)).body.warnings.filter((w: { rule: string }) => w.rule === 'R99');
    assert.equal(bad.length, 2, JSON.stringify(bad));
    await db.rule.delete({ where: { code: 'R99' } });
  });
});
