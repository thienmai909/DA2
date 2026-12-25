import { STATUS } from '@/lib/format';
import type { BookingStatus } from '@/lib/types';

export const ErrorNote = ({ text }: { text: string }) => (text ? <p role="alert" className="rounded-md bg-clay-soft px-3 py-2 text-sm text-clay">{text}</p> : null);

export function StatusTag({ status }: { status: BookingStatus }) {
  const waiting = ['PENDING_DEPOSIT', 'DEPOSIT_PAID', 'REFUND_PENDING'].includes(status);
  const closed = ['CANCELLED', 'EXPIRED', 'REFUNDED'].includes(status);
  return <span className={`whitespace-nowrap rounded px-2 py-0.5 text-xs font-medium ${waiting ? 'bg-clay-soft text-clay' : closed ? 'bg-paper text-mute' : 'bg-pine-soft text-pine'}`}>{STATUS[status]}</span>;
}
export const Rating = ({ avg, count }: { avg: number; count: number }) => <span className="text-sm text-mute">{count ? `★ ${avg.toFixed(1)} (${count} đánh giá)` : 'Chưa có đánh giá'}</span>;
