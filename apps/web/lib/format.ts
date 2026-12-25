import type { BookingAction, BookingStatus } from './types';

export const money = (n: number) => new Intl.NumberFormat('vi-VN').format(n) + ' ₫';
export const percent = (n: number) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 }).format(n) + '%';
export const date = (iso: string) => iso.slice(0, 10).split('-').reverse().join('/');
export const dateTime = (iso: string) => new Intl.DateTimeFormat('vi-VN', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' }).format(new Date(iso));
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
};
