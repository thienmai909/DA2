import 'reflect-metadata';
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import type { INestApplication } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { hashPassword } from '../auth/password.js';
import { BookingsService } from '../bookings/bookings.service.js';
import { addDays, formatDate, today } from '../common/dates.js';
import { PrismaService } from '../common/prisma.service.js';
import { PaymentsService } from '../payments/payments.module.js';
import { amenities } from '../seed/data.js';
import { seedRules } from '../seed/rules.js';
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
  await db.$executeRaw`TRUNCATE "User", "Amenity", "Rule", "Property", "Booking", "Payment", "Review", "Occupancy" CASCADE`;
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
  it('danh mục tiêu chí đủ để giao diện tự dựng biểu mẫu', async () => {
    const { body } = await call('GET', '/search/criteria');
    const find = (key: string) => body.criteria.find((c: { key: string }) => c.key === key);
    assert.deepEqual(find('city').options, [{ value: 'Đà Lạt', label: 'Đà Lạt' }]);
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
    const urls = await Promise.all([1, 2, 3].map(() => call('POST', `/bookings/${b.id}/deposit`, {}, guest)));
    assert.equal(new Set(urls.map((u) => u.body.url)).size, 1, 'bấm nhiều lần dùng chung một giao dịch');
    await pay(b.id, guest);
    assert.equal((await call('GET', `/bookings/${b.id}`, undefined, guest)).body.status, 'DEPOSIT_PAID');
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
