/** Bỏ dấu và viết thường, để gõ "da lat" vẫn ra "Đà Lạt". */
export const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();
export const digits = (s: string) => s.replace(/\D/g, '').slice(0, 12);
export const group = (s: string | number) => (s === '' ? '' : new Intl.NumberFormat('vi-VN').format(Number(s)));
