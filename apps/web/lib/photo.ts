const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?w=1600&q=75&fm=jpg&fit=crop`;
/** Ảnh trang trí ở trang chủ, lấy từ Unsplash. */
export const PHOTO = { hero: unsplash('1566073771259-6a8506099945'), party: unsplash('1571896349842-33c89424de2d'), lake: unsplash('1501785888041-af3ef285b470'), beach: unsplash('1507525428034-b723cf961d3e'), forest: unsplash('1441974231531-c6227db76b6e') };

/** Unsplash tự thu nhỏ theo tham số w, nên trình duyệt chỉ tải cỡ cần dùng. Nguồn khác giữ nguyên. */
export const srcSet = (url: string) => url.startsWith('https://images.unsplash.com/') ? [400, 800, 1200, 1600].map((w) => `${url.replace(/([?&]w=)\d+/, `$1${w}`)} ${w}w`).join(', ') : undefined;
