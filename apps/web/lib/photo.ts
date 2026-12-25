const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?w=1600&q=75&fm=jpg&fit=crop`;
/** Ảnh trang trí ở trang chủ, lấy từ Unsplash. */
export const PHOTO = { hero: unsplash('1566073771259-6a8506099945'), party: unsplash('1529333166437-7750a6dd5a70'), family: unsplash('1542037104857-ffbb0b9155fb'), couple: unsplash('1494774157365-9e04c6720e47'), work: unsplash('1499750310107-5fef28a66643') };

/** Unsplash tự thu nhỏ theo tham số w, nên trình duyệt chỉ tải cỡ cần dùng. Nguồn khác giữ nguyên. */
export const srcSet = (url: string) => url.startsWith('https://images.unsplash.com/') ? [400, 800, 1200, 1600].map((w) => `${url.replace(/([?&]w=)\d+/, `$1${w}`)} ${w}w`).join(', ') : undefined;
