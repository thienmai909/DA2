import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { amenityIndex, columnOf, COLUMNS, readAmenities, readLinks, readPoint, whole } from '../admin/columns.js';
import { readCsv, readXlsx, writeXlsx } from '../common/sheet.js';
import { readMapUrl } from '../properties/map-url.js';
import { canonicalCity, plain } from '../properties/quality.js';
import { amenities } from '../seed/data.js';

describe('đọc ô trong tệp nhập', () => {
  it('số viết kiểu Việt, kiểu Mỹ, kiểu Excel', () => {
    for (const t of ['1500000', '1.500.000', '1,500,000', '1 500 000', '1.500.000 ₫', '1.500.000đ', '1500000 VND', '1500000.0', '1.5E+6', '1.5e6']) assert.equal(whole(t), 1_500_000, t);
    assert.equal(whole('320 m²'), 320);
    for (const t of ['', 'abc', '1.5', '1,5 triệu', '-5', '1.50.000', '12a']) assert.equal(whole(t), null, t);
  });
  it('tọa độ chép từ nhiều nơi', () => {
    const want = { latitude: 11.932, longitude: 108.43 };
    for (const t of ['11.932, 108.43', '11.932,108.43', '(11.932, 108.43)', '11,932; 108,43', '11,932 108,43', '11,932, 108,43', ' 11.932000  108.430000 ', 'https://www.google.com/maps/place/X/@11.932,108.43,17z/data=!3m1', 'https://www.google.com/maps?q=11.932,108.43', 'https://www.google.com/maps/place/X/@1.5,2.5,17z/data=!3d11.932!4d108.43']) assert.deepEqual(readPoint(t), want, t);
    assert.deepEqual(readPoint(`11°55'55.2"N 108°25'48.0"E`), want);
    assert.match(readPoint('108.43, 11.932') as string, /đảo/);
    for (const t of ['Đà Lạt', '11.932', 'https://maps.app.goo.gl/abc', '11,9404']) assert.equal(typeof readPoint(t), 'string', t);
  });
  it('liên kết địa điểm chỉ nhận của Google Maps', () => {
    const ok = { 'https://maps.app.goo.gl/AbC-1': 'https://maps.app.goo.gl/AbC-1', 'Villa Đồi Thông\nhttp://maps.app.goo.gl/AbC1?g_st=ic': 'https://maps.app.goo.gl/AbC1?g_st=ic', 'goo.gl/maps/xyz': 'https://goo.gl/maps/xyz', 'https://www.google.com/maps/place/Villa+X/@11.9,108.4,17z': 'https://www.google.com/maps/place/Villa+X/@11.9,108.4,17z', 'https://maps.google.com/?cid=123': 'https://maps.google.com/?cid=123' };
    for (const [t, url] of Object.entries(ok)) assert.deepEqual(readMapUrl(t), { url }, t);
    for (const t of ['Đà Lạt', 'https://maps.app.goo.gl.evil.com/a', 'https://evil.com/maps/place/x', 'https://google.com@evil.com/maps/place/x', 'https://www.google.com/url?q=https://evil.com', 'javascript:alert(1)//google.com/maps/place/x', 'https://www.google.com:8443/maps/place/x', 'https://www.google.com/maps/@11.9,108.4,17z', 'https://goo.gl/abc', 'https://maps.app.goo.gl/']) assert.ok('error' in readMapUrl(t), t);
  });
  it('tiện ích viết bằng tên, mã, tên gọi khác, kể cả tên có dấu phẩy', () => {
    const index = amenityIndex(amenities);
    assert.deepEqual(readAmenities('Bể bơi, Hàng rào, cổng riêng, Wi-Fi', index), { codes: ['pool', 'fence', 'wifi'], unknown: [] });
    assert.deepEqual(readAmenities('ho boi; máy lạnh\nbbq, pool', index), { codes: ['pool', 'air_conditioner', 'bbq'], unknown: [] });
    assert.deepEqual(readAmenities('Bếp, Sân golf, Lò sưởi', index), { codes: ['kitchen'], unknown: ['Sân golf', 'Lò sưởi'] });
  });
  it('liên kết ảnh', () => {
    assert.deepEqual(readLinks('https://a.vn/1.jpg\nhttps://a.vn/2.jpg, https://a.vn/3.jpg,https://a.vn/1.jpg', 'Ảnh').urls, ['https://a.vn/1.jpg', 'https://a.vn/2.jpg', 'https://a.vn/3.jpg']);
    assert.deepEqual(readLinks('https://a.vn/w_800,h_600/1.jpg', 'Ảnh').urls, ['https://a.vn/w_800,h_600/1.jpg']);
    assert.match(readLinks('https://drive.google.com/file/d/1/view', 'Ảnh').errors[0]!, /không phải tệp/);
  });
  it('tên cột và thành phố viết nhiều kiểu', () => {
    for (const c of COLUMNS) assert.equal(columnOf(c.label), c.key);
    assert.equal(columnOf(' TÊN CĂN * '), 'title');
    assert.equal(columnOf('dien tich (m2)'), 'areaM2');
    assert.equal(columnOf('Ghi chú'), undefined);
    for (const t of ['da lat', 'ĐÀ LẠT', 'Tp. Đà Lạt', 'Thành phố Đà Lạt', 'Dalat', 'Đà  Lạt ']) assert.equal(canonicalCity(t), 'Đà Lạt', t);
    assert.equal(canonicalCity('Sapa'), 'Sa Pa');
    assert.equal(canonicalCity('Măng Đen'), 'Măng Đen');
    assert.equal(plain('Đường Số 5'), 'duong so 5');
  });
});

describe('bảng tính', () => {
  it('ghi rồi đọc lại .xlsx giữ nguyên chữ Việt, số, xuống dòng, ký tự đặc biệt', () => {
    const rows = [['Tên', 'Giá', 'Ảnh'], ['Nhà "A" & <B>', 1_500_000, 'https://a\nhttps://b'], ['', '', ''], ['Đồi Thông', 0.5, '=1+1']];
    const back = readXlsx(writeXlsx([{ name: 'Căn nhà', widths: [10, 10, 10], rows }]));
    assert.deepEqual(back[0], ['Tên', 'Giá', 'Ảnh']);
    assert.deepEqual(back[1], ['Nhà "A" & <B>', '1500000', 'https://a\nhttps://b']);
    assert.deepEqual(back[3], ['Đồi Thông', '0.5', '=1+1']);
  });
  it('đọc .csv dấu phẩy, chấm phẩy, có nháy kép', () => {
    const csv = (t: string) => readCsv(new TextEncoder().encode(t));
    assert.deepEqual(csv('\ufeffTên;Giá\r\n"A; ""B""";1.000\r\n').slice(0, 2), [['Tên', 'Giá'], ['A; "B"', '1.000']]);
    assert.deepEqual(csv('Tên,Giá\nA,"1,000"')[1], ['A', '1,000']);
    assert.throws(() => readCsv(Uint8Array.from([0xd0, 0xe0, 0x41])), /UTF-8/);
  });
  it('tệp hỏng báo lỗi dễ hiểu', () => { assert.throws(() => readXlsx(Uint8Array.from([0x50, 0x4b, 3, 4, 0, 0])), /Không đọc được tệp Excel|trang tính/); });
});
