const unsplash = (id: string) => `https://images.unsplash.com/photo-${id}?w=1600&q=75&fm=jpg&fit=crop`;
/** Ảnh trang trí ở trang chủ, lấy từ Unsplash. Bốn ảnh sau hero là ảnh dự phòng của khu tâm trạng, chỉ dùng khi chưa có căn phù hợp. Luôn là ảnh chỗ ở. */
export const PHOTO = { hero: unsplash('1566073771259-6a8506099945'), party: unsplash('1571896349842-33c89424de2d'), family: unsplash('1600585154340-be6161a56a0c'), couple: unsplash('1499793983690-e29da59ef1c2'), work: unsplash('1502672260266-1c1ef2d93688') };

/** Unsplash tự thu nhỏ theo tham số w, nên trình duyệt chỉ tải cỡ cần dùng. Nguồn khác giữ nguyên. */
export const srcSet = (url: string) => url.startsWith('https://images.unsplash.com/') ? [400, 800, 1200, 1600].map((w) => `${url.replace(/([?&]w=)\d+/, `$1${w}`)} ${w}w`).join(', ') : undefined;
