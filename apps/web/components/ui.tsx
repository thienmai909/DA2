import { STATUS } from '@/lib/format';
import type { BookingStatus } from '@/lib/types';

export const ErrorNote = ({ text }: { text: string }) => (text ? <p role="alert" className="rounded-2xl bg-coral-soft px-4 py-3 text-sm text-coral-ink">{text}</p> : null);

export function StatusTag({ status }: { status: BookingStatus }) {
  const waiting = ['PENDING_DEPOSIT', 'DEPOSIT_PAID', 'REFUND_PENDING'].includes(status);
  const closed = ['CANCELLED', 'EXPIRED', 'REFUNDED'].includes(status);
  return <span className={`whitespace-nowrap rounded-full px-3 py-1 text-xs font-medium ${waiting ? 'bg-coral-soft text-coral-ink' : closed ? 'bg-foam text-mute' : 'bg-pale text-ink'}`}>{STATUS[status]}</span>;
}
export const Rating = ({ avg, count }: { avg: number; count: number }) => <span className="text-sm text-mute">{count ? `★ ${avg.toLocaleString('vi-VN', { minimumFractionDigits: 1 })} (${count} đánh giá)` : 'Chưa có đánh giá'}</span>;
