/** Thông tin thương hiệu và liên hệ, dùng chung cho đầu trang, chân trang và tiêu đề tab. Chỉ cần sửa ở đây. */
export const SITE = {
  name: 'Hiên Sóng',
  tagline: 'Homestay và villa thuê nguyên căn cho cả nhóm',
  // TODO: phone, email, address và hours đang là nội dung MẪU. Thay bằng thông tin thật rồi đổi sample thành false.
  sample: true,
  phone: '0000 000 000',
  email: 'lienhe@example.com',
  address: 'Số nhà, đường, tỉnh thành',
  hours: '8:00 đến 21:00 mỗi ngày',
  /** Ví dụ { text: 'Facebook', href: 'https://facebook.com/ten-trang' }. Để trống thì chân trang không hiện mục này. */
  socials: [] as { text: string; href: string }[],
  since: 2026,
};

/** Xếp từ núi ra biển, cùng thứ tự với cảnh nền */
export const PLACES = [
  { city: 'Sa Pa', text: 'Bản mây và ruộng bậc thang' },
  { city: 'Đà Lạt', text: 'Đồi thông, hồ sớm sương' },
  { city: 'Đà Nẵng', text: 'Sơn Trà một bên, biển một bên' },
  { city: 'Vũng Tàu', text: 'Gần Sài Gòn, bước ra là biển' },
];
export const CITIES = PLACES.map((p) => p.city);

/** Dải ưu đãi trên cùng. Hệ thống CHƯA có mã giảm giá, nên chỉ ghi điều khách thật sự được hưởng khi đặt.
    Đổi nội dung thì đổi luôn PROMO_KEY để người đã đóng dải này thấy lại. */
export const PROMO_KEY = '2026-12';
export const PROMOS = [
  { tag: 'Yên tâm đặt', short: 'Hủy trước 7 ngày, hoàn đủ cọc', text: 'Hủy trước ngày nhận phòng từ 7 ngày, hoàn đủ tiền cọc', href: '/tim' },
  { tag: 'Giữa tuần', short: 'Chủ nhật tới thứ Năm giá nhẹ hơn', text: 'Ở từ Chủ nhật tới thứ Năm, nhiều căn có giá thấp hơn đêm cuối tuần', href: '/tim?sort=price' },
  { tag: 'Đi đông', short: 'Villa có bể bơi cho 10 người', text: 'Villa có bể bơi cho nhóm từ 10 người, thuê trọn căn', href: '/tim?guests=10&amenities=pool' },
];
