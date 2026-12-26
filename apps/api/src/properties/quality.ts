/** Bỏ dấu, chữ hoa và khoảng trắng thừa, để "Da Lat", "ĐÀ LẠT " và "Đà Lạt" được coi là một. */
export const plain = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Cách viết chuẩn của những nơi hay có homestay. Bộ lọc thành phố so đúng từng chữ, nên mỗi nơi chỉ được có một cách viết. */
export const CITIES = ['Đà Lạt', 'Vũng Tàu', 'Đà Nẵng', 'Sa Pa', 'Nha Trang', 'Hội An', 'Phú Quốc', 'Huế', 'Hạ Long', 'Phan Thiết', 'Mũi Né', 'Quy Nhơn', 'Hà Nội', 'TP. Hồ Chí Minh', 'Cần Thơ', 'Ninh Bình', 'Tam Đảo', 'Mộc Châu', 'Hà Giang', 'Hồ Tràm', 'Phú Yên', 'Buôn Ma Thuột', 'Bảo Lộc', 'Sa Đéc'];
const ALIAS: Record<string, string> = { sapa: 'Sa Pa', dalat: 'Đà Lạt', danang: 'Đà Nẵng', hanoi: 'Hà Nội', 'ho chi minh': 'TP. Hồ Chí Minh', 'tp ho chi minh': 'TP. Hồ Chí Minh', 'tp hcm': 'TP. Hồ Chí Minh', 'sai gon': 'TP. Hồ Chí Minh', hcm: 'TP. Hồ Chí Minh' };

/** Đưa tên thành phố về cách viết chuẩn, hoặc về cách viết đã có trong CSDL. */
export function canonicalCity(city: string, existing: string[] = []) {
  const clean = city.normalize('NFC').replace(/\s+/g, ' ').trim();
  const key = plain(clean);
  const bare = key.replace(/^(thanh pho|tp|thi xa|tx) /, '');
  return ALIAS[key] ?? ALIAS[bare] ?? [...CITIES, ...existing].find((c) => plain(c) === key || plain(c) === bare) ?? clean;
}

/** Hai căn bị coi là một khi cùng tên trong cùng thành phố, không phân biệt dấu và chữ hoa. Dùng chung cho biểu mẫu và tệp Excel. */
export const homeKey = (p: { title: string; city: string }) => `${plain(p.title)}|${plain(p.city)}`;

export interface Quality {
  latitude: number; longitude: number; bedrooms: number; beds: number; maxGuests: number; areaM2?: number | null; basePrice: number; weekendPrice?: number | null;
  /** Số ký tự mô tả, số tiện ích, số ảnh thường */
  description: number; amenities: number; images: number;
}
type Home = Omit<Quality, 'description' | 'amenities' | 'images'> & { description: string; amenities: unknown[]; media: { kind: string }[] };
export const measure = ({ description, amenities, media, ...p }: Home): Quality => ({ ...p, description: description.length, amenities: amenities.length, images: media.filter((m) => m.kind === 'IMAGE').length });

/** Điểm nên xem lại ở một căn. Không chặn lưu, vì có thể đúng là như vậy. */
export function issuesOf(p: Quality): string[] {
  const out: string[] = [];
  if (!p.images) out.push('Chưa có ảnh');
  if (!p.amenities) out.push('Chưa khai tiện ích nên khó được gợi ý');
  if (!(p.latitude >= 8 && p.latitude <= 23.5 && p.longitude >= 102 && p.longitude <= 114.5)) out.push(p.longitude >= 8 && p.longitude <= 23.5 && p.latitude >= 102 ? 'Vĩ độ và kinh độ đang bị đảo' : 'Tọa độ nằm ngoài Việt Nam');
  if (p.maxGuests > p.bedrooms * 6) out.push(`Nhận ${p.maxGuests} khách nhưng chỉ có ${p.bedrooms} phòng ngủ`);
  if (p.beds * 3 < p.maxGuests) out.push(`Nhận ${p.maxGuests} khách nhưng chỉ có ${p.beds} giường`);
  if (p.areaM2 && p.areaM2 < p.maxGuests * 4) out.push(`Diện tích ${p.areaM2} m² quá nhỏ cho ${p.maxGuests} khách`);
  if (p.weekendPrice && p.weekendPrice < p.basePrice) out.push('Giá cuối tuần thấp hơn giá ngày thường');
  if (p.weekendPrice && p.weekendPrice > p.basePrice * 4) out.push('Giá cuối tuần gấp hơn 4 lần giá ngày thường');
  if (p.description < 60) out.push('Mô tả còn ngắn');
  return out;
}
