/** Bỏ dấu, chữ hoa và khoảng trắng thừa, để "Da Lat", "ĐÀ LẠT " và "Đà Lạt" được coi là một. */
export const plain = (s: string) => s.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Cách viết chuẩn của những nơi hay có homestay. Bộ lọc thành phố so đúng từng chữ, nên mỗi nơi chỉ được có một cách viết. */
export const CITIES = [
  'Hà Nội', 'Ba Vì', 'Sóc Sơn', 'Hải Phòng', 'Cát Bà', 'Đồ Sơn', 'Hạ Long', 'Vân Đồn', 'Cô Tô', 'Móng Cái', 'Bắc Ninh', 'Bắc Giang', 'Hải Dương', 'Hưng Yên', 'Thái Bình', 'Nam Định', 'Phủ Lý', 'Ninh Bình', 'Vĩnh Yên', 'Tam Đảo', 'Việt Trì', 'Hòa Bình', 'Mai Châu', 'Lương Sơn', 'Thái Nguyên', 'Bắc Kạn', 'Ba Bể', 'Cao Bằng', 'Lạng Sơn', 'Mẫu Sơn', 'Tuyên Quang', 'Hà Giang', 'Đồng Văn', 'Hoàng Su Phì', 'Lào Cai', 'Sa Pa', 'Bắc Hà', 'Y Tý', 'Yên Bái', 'Mù Cang Chải', 'Sơn La', 'Mộc Châu', 'Tà Xùa', 'Điện Biên Phủ', 'Lai Châu',
  'Thanh Hóa', 'Sầm Sơn', 'Pù Luông', 'Vinh', 'Cửa Lò', 'Hà Tĩnh', 'Đồng Hới', 'Phong Nha', 'Đông Hà', 'Huế', 'Lăng Cô', 'Đà Nẵng', 'Hội An', 'Tam Kỳ', 'Quảng Ngãi', 'Lý Sơn', 'Kon Tum', 'Măng Đen', 'Pleiku', 'Quy Nhơn', 'Phú Yên', 'Buôn Ma Thuột', 'Nha Trang', 'Cam Ranh', 'Phan Rang', 'Ninh Chữ', 'Gia Nghĩa', 'Tà Đùng', 'Đà Lạt', 'Bảo Lộc', 'Phan Thiết', 'Mũi Né', 'La Gi', 'Phú Quý',
  'TP. Hồ Chí Minh', 'Cần Giờ', 'Thủ Dầu Một', 'Biên Hòa', 'Đồng Xoài', 'Tây Ninh', 'Bà Rịa', 'Vũng Tàu', 'Long Hải', 'Hồ Tràm', 'Côn Đảo', 'Tân An', 'Mỹ Tho', 'Bến Tre', 'Trà Vinh', 'Vĩnh Long', 'Cao Lãnh', 'Sa Đéc', 'Long Xuyên', 'Châu Đốc', 'Rạch Giá', 'Hà Tiên', 'Phú Quốc', 'Nam Du', 'Cần Thơ', 'Vị Thanh', 'Sóc Trăng', 'Bạc Liêu', 'Cà Mau',
];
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
