// Các cột của tệp nhập căn. Tệp mẫu, tệp xuất, phần kiểm tra và bảng hướng dẫn đều lấy từ đây.
import { LIMITS } from '../properties/properties.dto.js';
import { plain } from '../properties/quality.js';

const vn = (n: number) => n.toLocaleString('vi-VN');
const range = (key: keyof typeof LIMITS) => `Từ ${vn(LIMITS[key].min)} đến ${vn(LIMITS[key].max)}`;

export interface Column {
  key: string;
  label: string;
  /** Tên cột khác vẫn được hiểu là cột này */
  alias?: string[];
  need: 'Bắt buộc' | 'Nên có' | 'Không bắt buộc';
  width: number;
  help: string;
  example: string;
}
export const COLUMNS = [
  { key: 'id', label: 'Mã căn', alias: ['ma', 'id'], need: 'Không bắt buộc', width: 14, help: 'Để trống khi thêm căn mới. Khi sửa căn đã có, giữ nguyên mã lấy từ tệp xuất ra.', example: '' },
  { key: 'title', label: 'Tên căn', alias: ['ten', 'ten nha', 'tieu de'], need: 'Bắt buộc', width: 30, help: `Từ ${LIMITS.title.min} đến ${LIMITS.title.max} ký tự. Hai căn cùng tên trong một thành phố bị coi là trùng.`, example: 'Villa Đồi Thông' },
  { key: 'type', label: 'Loại nhà', alias: ['loai'], need: 'Bắt buộc', width: 12, help: 'Homestay hoặc Villa', example: 'Villa' },
  { key: 'hostEmail', label: 'Email chủ nhà', alias: ['email', 'chu nha'], need: 'Bắt buộc', width: 26, help: 'Email của tài khoản chủ nhà đã có trên web. Xem trang tính Chủ nhà.', example: 'chunha@example.com' },
  { key: 'city', label: 'Thành phố', alias: ['tinh thanh', 'noi den', 'dia diem'], need: 'Bắt buộc', width: 16, help: 'Tên thành phố hoặc điểm du lịch. "Da Lat", "TP. Đà Lạt" đều được đưa về "Đà Lạt".', example: 'Đà Lạt' },
  { key: 'address', label: 'Địa chỉ', need: 'Bắt buộc', width: 34, help: `Từ ${LIMITS.address.min} đến ${LIMITS.address.max} ký tự`, example: '12 Trần Hưng Đạo, Phường 3' },
  { key: 'point', label: 'Tọa độ', alias: ['toa do google maps', 'vi do kinh do', 'vi tri'], need: 'Bắt buộc', width: 24, help: 'Trong Google Maps, bấm chuột phải vào vị trí căn nhà rồi bấm dòng số đầu tiên để chép. Vĩ độ đứng trước.', example: '11.93200, 108.43000' },
  { key: 'mapUrl', label: 'Liên kết Google Maps', alias: ['link google maps', 'google maps', 'link map', 'link ban do'], need: 'Không bắt buộc', width: 34, help: 'Để khách được chỉ đường tới đúng địa điểm có tên. Trong Google Maps, mở căn nhà, bấm Chia sẻ rồi sao chép liên kết. Khi sửa căn, ghi "không" để bỏ liên kết cũ.', example: 'https://maps.app.goo.gl/AbCd1234' },
  { key: 'bedrooms', label: 'Phòng ngủ', alias: ['so phong ngu'], need: 'Bắt buộc', width: 11, help: range('bedrooms'), example: '5' },
  { key: 'beds', label: 'Số giường', alias: ['giuong'], need: 'Bắt buộc', width: 11, help: range('beds'), example: '7' },
  { key: 'bathrooms', label: 'Phòng tắm', alias: ['so phong tam', 'phong ve sinh'], need: 'Bắt buộc', width: 11, help: range('bathrooms'), example: '4' },
  { key: 'maxGuests', label: 'Số khách tối đa', alias: ['so khach', 'khach toi da', 'suc chua'], need: 'Bắt buộc', width: 13, help: range('maxGuests'), example: '14' },
  { key: 'areaM2', label: 'Diện tích (m²)', alias: ['dien tich'], need: 'Không bắt buộc', width: 13, help: `${range('areaM2')}. Chưa biết thì để trống, web ghi "Chưa rõ diện tích". Khi sửa căn, ghi "không" để bỏ diện tích cũ.`, example: '320' },
  { key: 'basePrice', label: 'Giá ngày thường', alias: ['gia', 'gia moi dem', 'gia 1 dem'], need: 'Bắt buộc', width: 16, help: `Giá cả căn cho một đêm, tính bằng đồng. ${range('basePrice')}.`, example: '3.200.000' },
  { key: 'weekendPrice', label: 'Giá cuối tuần', alias: ['gia thu sau thu bay'], need: 'Không bắt buộc', width: 16, help: 'Giá đêm thứ Sáu và thứ Bảy. Để trống thì dùng giá ngày thường. Khi sửa căn, ghi "không" để bỏ giá cuối tuần.', example: '3.900.000' },
  { key: 'cleaningFee', label: 'Phí dọn dẹp', alias: ['phi don'], need: 'Không bắt buộc', width: 14, help: 'Thu một lần mỗi đơn. Để trống là 0.', example: '300.000' },
  { key: 'depositPercent', label: 'Tiền cọc (%)', alias: ['dat coc', 'coc', 'tien coc'], need: 'Không bắt buộc', width: 11, help: `${range('depositPercent')}. Để trống là 30.`, example: '30' },
  { key: 'amenities', label: 'Tiện ích', need: 'Nên có', width: 40, help: 'Tên hoặc mã tiện ích, cách nhau bằng dấu phẩy. Hệ chuyên gia dựa vào cột này để gợi ý, nên hãy điền đủ. Xem trang tính Tiện ích.', example: 'Bể bơi, Khu nướng BBQ, Wifi' },
  { key: 'description', label: 'Mô tả', alias: ['gioi thieu'], need: 'Bắt buộc', width: 50, help: `Từ ${LIMITS.description.min} đến ${vn(LIMITS.description.max)} ký tự`, example: 'Nhà nằm trên đồi thông, cách hồ Xuân Hương 10 phút đi xe...' },
  { key: 'images', label: 'Ảnh', alias: ['hinh', 'hinh anh', 'link anh'], need: 'Nên có', width: 40, help: 'Liên kết https tới tệp ảnh, mỗi liên kết một dòng trong ô (Alt + Enter). Ảnh đầu là ảnh đại diện. Chưa có liên kết thì để trống rồi tải ảnh từ máy lên trong trang sửa căn.', example: 'https://example.com/anh-1.jpg' },
  { key: 'panoramas', label: 'Ảnh 360', alias: ['anh 360 do', 'panorama'], need: 'Không bắt buộc', width: 30, help: 'Liên kết https tới ảnh 360 độ, ảnh rộng gấp đôi chiều cao', example: '' },
  { key: 'videos', label: 'Video', need: 'Không bắt buộc', width: 30, help: 'Liên kết https tới tệp video .mp4', example: '' },
] as const satisfies Column[];
export type Key = (typeof COLUMNS)[number]['key'];
export const LABEL = Object.fromEntries(COLUMNS.map((c) => [c.key, c.label])) as Record<Key, string>;
export const REQUIRED = COLUMNS.filter((c) => c.need === 'Bắt buộc').map((c) => c.key);
/** Cột chỉ cần khi tạo mới nên có thể vắng trong tệp dùng để sửa */
export const columnOf = (header: string): Key | undefined => {
  const name = plain(header.replace(/\*/g, ''));
  return (COLUMNS as readonly Column[]).find((c) => plain(c.label) === name || c.alias?.includes(name))?.key as Key | undefined;
};

/** Ghi "không" để xóa giá trị cũ khi sửa căn. Ô trống nghĩa là giữ nguyên. */
export const isNone = (text: string) => ['khong', 'khong co'].includes(plain(text)) || /^[-–]+$/.test(text.trim());

/** "1.500.000 ₫", "1,500,000" và "1500000.0" đều là 1500000. null khi không phải số nguyên. */
export function whole(text: string): number | null {
  const s = text.normalize('NFKC').replace(/(₫|đồng|vnđ|vnd|đ|m2|%)\s*$/i, '').replace(/\s/g, '');
  if (/^\d+(\.0+)?$/.test(s)) return Number(s);
  if (/^\d{1,3}([.,]\d{3})+$/.test(s)) return Number(s.replace(/[.,]/g, ''));
  // Excel lưu số lớn dạng 1.5E+6
  if (/^\d+(\.\d+)?e\+?\d+$/i.test(s) && Number.isInteger(Number(s))) return Number(s);
  return null;
}

/** Đọc tọa độ chép từ Google Maps: "11.94, 108.45", "11,94; 108,45", 11°56'25"N 108°27'29"E hoặc liên kết đầy đủ. Trả về câu báo lỗi khi không đọc được. */
export function readPoint(text: string): { latitude: number; longitude: number } | string {
  const s = text.normalize('NFKC').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();
  let pair: [number, number] | undefined;
  const dms = /^(\d+)° ?(\d+)['′’] ?([\d.]+)(?:"|″|”|'')? ?([NSB])[ ,]*(\d+)° ?(\d+)['′’] ?([\d.]+)(?:"|″|”|'')? ?([EWĐT])$/i.exec(s);
  if (dms) {
    const at = (i: number) => (Number(dms[i]) + Number(dms[i + 1]) / 60 + Number(dms[i + 2]) / 3600) * (/[SWT]/i.test(dms[i + 3]!) ? -1 : 1);
    pair = [at(1), at(5)];
  } else if (/^https?:/i.test(s)) {
    const m = /!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/.exec(s) ?? /[@=/](-?\d+\.\d+),\+?(-?\d+\.\d+)/.exec(s);
    if (!m) return 'Tọa độ: liên kết này không chứa tọa độ. Trong Google Maps, bấm chuột phải vào vị trí rồi bấm dòng số đầu tiên để chép.';
    pair = [Number(m[1]), Number(m[2])];
  } else {
    const m = /^(-?\d+(?:\.\d+)?) ?[,; ] ?(-?\d+(?:\.\d+)?)$/.exec(s) ?? /^(-?\d+,\d+) ?[; ] ?(-?\d+,\d+)$/.exec(s) ?? /^(-?\d+,\d+), (-?\d+,\d+)$/.exec(s);
    if (m) pair = [Number(m[1]!.replace(',', '.')), Number(m[2]!.replace(',', '.'))];
  }
  if (!pair) return 'Tọa độ: viết vĩ độ trước, kinh độ sau, ví dụ 11.9320, 108.4300';
  const [latitude, longitude] = pair.map((n) => Math.round(n * 1e6) / 1e6) as [number, number];
  if (Math.abs(latitude) > 90 && Math.abs(longitude) <= 90) return 'Tọa độ: vĩ độ và kinh độ đang bị đảo. Viết vĩ độ trước, ví dụ 11.9320, 108.4300';
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return 'Tọa độ nằm ngoài phạm vi cho phép';
  return { latitude, longitude };
}

/** Cách gọi khác của các tiện ích có sẵn */
const SYNONYM: Record<string, string> = {
  'ho boi': 'pool', 'be boi rieng': 'pool', 'ho boi rieng': 'pool', bbq: 'bbq', nuong: 'bbq', 'do nuong': 'bbq', 'bep nuong': 'bbq', 'san bbq': 'bbq', vuon: 'garden', 'may lanh': 'air_conditioner', 'dieu hoa nhiet do': 'air_conditioner', 'wi fi': 'wifi', internet: 'wifi',
  'nha bep': 'kitchen', 'bep nau an': 'kitchen', 'cho do xe': 'parking', 'bai do xe': 'parking', 'bai dau xe': 'parking', 'cho de xe': 'parking', 'dau xe': 'parking', 'view bien': 'sea_view', 'nhin ra bien': 'sea_view', 'view nui': 'mountain_view', 'nhin ra nui': 'mountain_view',
  'hang rao': 'fence', 'cong rieng': 'fence', 'phong tang tret': 'ground_floor_room', 'phong ngu tang 1': 'ground_floor_room', 'khu vui choi': 'kids_area', 'may giat do': 'washer', 'ban lam viec rieng': 'workspace', 'goc lam viec': 'workspace',
};
export type AmenityIndex = Map<string, string>;
export function amenityIndex(list: { code: string; name: string }[]): AmenityIndex {
  const codes = new Set(list.map((a) => a.code));
  return new Map([...Object.entries(SYNONYM).filter(([, code]) => codes.has(code)), ...list.flatMap((a) => [[plain(a.code), a.code], [plain(a.name), a.code]] as [string, string][])]);
}
/** Tên tiện ích có thể chứa dấu phẩy ("Hàng rào, cổng riêng"), nên thử ghép từ cụm dài nhất. */
export function readAmenities(text: string, index: AmenityIndex) {
  const codes = new Set<string>(), unknown: string[] = [];
  for (const part of text.split(/[;\n\r|]+/)) {
    const words = part.split(',').map((w) => w.trim()).filter(Boolean);
    for (let i = 0; i < words.length;) {
      let size = words.length - i;
      while (size > 1 && !index.has(plain(words.slice(i, i + size).join(' ')))) size--;
      const code = index.get(plain(words.slice(i, i + size).join(' ')));
      if (code) codes.add(code); else unknown.push(words[i]!);
      i += size;
    }
  }
  return { codes: [...codes], unknown };
}

const NOT_FILE = /^https:\/\/((drive|docs|photos)\.google\.com|photos\.app\.goo\.gl|(www\.|m\.)?facebook\.com|(www\.)?dropbox\.com|1drv\.ms|onedrive\.live\.com|(www\.|m\.)?youtube\.com|youtu\.be|zalo\.me)\//i;
export function readLinks(text: string, label: string) {
  const urls: string[] = [], errors: string[] = [];
  for (const raw of text.split(/[\s|]+|[,;](?=https?:\/\/)/i)) {
    const url = raw.replace(/[,;]+$/, '');
    if (!url) continue;
    if (NOT_FILE.test(url)) errors.push(`${label}: ${new URL(url).hostname} chỉ mở ra trang xem, không phải tệp nên không hiện được trên web. Hãy tải ảnh từ máy lên trong trang sửa căn.`);
    else if (!urls.includes(url)) urls.push(url);
  }
  return { urls, errors: [...new Set(errors)] };
}
