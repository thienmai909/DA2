import type { BookingAction, BookingStatus } from './types';

/** Dấu cách không ngắt dòng, để ký hiệu ₫ luôn đi cùng con số */
export const money = (n: number) => new Intl.NumberFormat('vi-VN').format(n) + '\u00a0₫';
export const percent = (n: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(n) + '%';
export const date = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
/** Khoảng ngày viết gọn: 13 đến 15/02/2027, hoặc 30/01 đến 02/02/2027 khi khác tháng */
export const span = (from: string, to: string) => { const [a, b] = [date(from), date(to)]; return `${a.slice(2) === b.slice(2) ? a.slice(0, 2) : a.slice(5) === b.slice(5) ? a.slice(0, 5) : a} đến ${b}`; };
const CLOCK = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Asia/Ho_Chi_Minh' });
/** Ví dụ 02:54, 26/12/2026 */
export const dateTime = (iso: string) => { const p = Object.fromEntries(CLOCK.formatToParts(new Date(iso)).map((x) => [x.type, x.value])); return `${p.hour}:${p.minute}, ${p.day}/${p.month}/${p.year}`; };
/** Địa chỉ kèm thành phố, không lặp lại khi địa chỉ đã có tên thành phố */
export const place = (p: { address: string; city: string }) => (p.address.includes(p.city) ? p.address : `${p.address}, ${p.city}`);
export const todayIso = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date());
export const addDays = (iso: string, n: number) => new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

export const TYPE = { HOMESTAY: 'Homestay', VILLA: 'Villa' } as const;
export const PROPERTY_STATUS = { PENDING: 'Chờ duyệt', APPROVED: 'Đang hiển thị', REJECTED: 'Bị từ chối', HIDDEN: 'Đã ẩn' } as const;
export const STATUS: Record<BookingStatus, string> = {
  PENDING_DEPOSIT: 'Chờ đặt cọc', DEPOSIT_PAID: 'Đã cọc, chờ xác nhận', CONFIRMED: 'Đã xác nhận', CHECKED_IN: 'Đang ở', COMPLETED: 'Hoàn thành',
  CANCELLED: 'Đã hủy', EXPIRED: 'Quá hạn cọc', REFUND_PENDING: 'Chờ hoàn tiền', REFUNDED: 'Đã hoàn tiền',
};
export const ACTION: Record<BookingAction, string> = { confirm: 'Xác nhận đơn', cancel: 'Hủy đơn', check_in: 'Khách nhận phòng', complete: 'Khách trả phòng', mark_refunded: 'Đánh dấu đã hoàn tiền' };
export const AD_STATUS = { PENDING: 'Chờ thanh toán', ACTIVE: 'Đang chạy', STOPPED: 'Đã dừng' } as const;
export const PAYMENT_KIND = { DEPOSIT: 'Tiền cọc', AD: 'Quảng cáo', REFUND: 'Hoàn tiền' } as const;
export const LOG: Record<string, string> = {
  'commission.default': 'Đổi hoa hồng chung', 'commission.host': 'Đổi hoa hồng riêng', 'settlement.create': 'Đối soát', 'settlement.void': 'Hủy đối soát',
  'ad_package.save': 'Lưu gói quảng cáo', 'ad.stop': 'Dừng quảng cáo', 'payment.refunded': 'Hoàn khoản trả thừa', 'booking.refunded': 'Hoàn tiền cọc',
  'property.create': 'Thêm căn', 'property.delete': 'Xóa hẳn căn', 'property.update': 'Sửa căn', 'property.import': 'Nhập từ tệp', 'property.sample': 'Căn mẫu', 'property.status': 'Đổi trạng thái căn', 'host.create': 'Thêm chủ nhà', 'host.update': 'Sửa chủ nhà', 'host.delete': 'Xóa chủ nhà', 'amenity.save': 'Lưu tiện ích', 'amenity.delete': 'Xóa tiện ích', 'rule.save': 'Lưu luật', 'rule.delete': 'Xóa luật',
};
