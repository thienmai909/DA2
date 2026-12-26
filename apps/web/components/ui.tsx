import type { ReactNode } from 'react';
import { PROPERTY_STATUS, STATUS } from '@/lib/format';
import type { BookingStatus, Property } from '@/lib/types';

export const ErrorNote = ({ text }: { text: string }) => (text ? <p role="alert" className="rounded-2xl bg-coral-soft px-4 py-3 text-sm text-coral-ink">{text}</p> : null);

/** Màu cam là việc đang chờ chính người xem. Với khách chỉ có bước đặt cọc; chờ xác nhận và chờ hoàn tiền là việc của chủ nhà và web. */
export function StatusTag({ status, guest }: { status: BookingStatus; guest?: boolean }) {
  const waiting = status === 'PENDING_DEPOSIT' || (!guest && ['DEPOSIT_PAID', 'REFUND_PENDING'].includes(status));
  const closed = ['CANCELLED', 'EXPIRED', 'REFUNDED'].includes(status);
  return <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${waiting ? 'bg-coral-soft text-coral-ink' : closed ? 'bg-foam text-mute' : 'bg-pale text-ink'}`}>{STATUS[status]}</span>;
}
/** Trạng thái của căn nhà */
export const HomeTag = ({ status }: { status: Property['status'] }) => <span className={`inline-block rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap ${status === 'PENDING' ? 'bg-coral-soft text-coral-ink' : status === 'APPROVED' ? 'bg-pale text-ink' : 'bg-foam text-mute'}`}>{PROPERTY_STATUS[status]}</span>;
/** Đang tải: giữ sẵn chỗ để trang không nhảy khi có dữ liệu */
export const Loading = ({ rows = 5 }: { rows?: number }) => <div role="status" className="grid gap-2"><span className="sr-only">Đang tải</span>{Array.from({ length: rows }, (_, i) => <span key={i} className="wait h-16 rounded-2xl!" />)}</div>;
/** Khi chưa có gì để hiện: nói rõ vì sao và việc nên làm tiếp */
export const Empty = ({ text, children }: { text: string; children?: ReactNode }) => <div className="grid justify-items-center gap-4 rounded-3xl border-2 border-dashed border-cadet px-5 py-10 text-center"><p className="max-w-[50ch]">{text}</p>{children}</div>;
export function Pages({ page, total, size, go }: { page: number; total: number; size: number; go: (page: number) => void }) {
  const last = Math.max(1, Math.ceil(total / size));
  if (last === 1) return null;
  return <nav aria-label="Phân trang" className="mt-4 flex items-center justify-between gap-3"><button type="button" className="btn-quiet" disabled={page <= 1} onClick={() => go(page - 1)}>Trang trước</button><span>Trang {page} trên {last}</span><button type="button" className="btn-quiet" disabled={page >= last} onClick={() => go(page + 1)}>Trang sau</button></nav>;
}

/* Sao vẽ bằng hình: ký tự ★ không có trong phông chữ nên mỗi máy hiện một kiểu khác nhau */
export const Star = ({ className = '' }: { className?: string }) => <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={`inline-block size-[.95em] shrink-0 align-[-.08em] ${className}`}><path d="m12 2 3 6.6 7 .8-5.2 4.8 1.4 7L12 17.7l-6.2 3.5 1.4-7L2 9.4l7-.8Z" /></svg>;
export const Stars = ({ n, className = '' }: { n: number; className?: string }) => <span role="img" aria-label={`${n} trên 5 sao`} className={`inline-flex gap-0.5 text-coral-ink ${className}`}>{[1, 2, 3, 4, 5].map((i) => <Star key={i} className={i > n ? 'opacity-30' : ''} />)}</span>;
