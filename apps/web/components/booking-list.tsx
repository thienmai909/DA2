import Link from 'next/link';
import { date, money } from '@/lib/format';
import type { Booking } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { ErrorNote, StatusTag } from './ui';

export function BookingList({ path, empty, showGuest }: { path: string; empty: string; showGuest?: boolean }) {
  const { data, error } = useLoad<Booking[]>(path);
  if (error) return <ErrorNote text={error} />;
  if (!data) return <p className="text-mute">Đang tải…</p>;
  if (!data.length) return <p className="text-mute">{empty}</p>;
  return (
    <ul className="grid gap-3">{data.map((b) => (
      <li key={b.id} className="rise"><Link href={`/bookings/${b.id}`} className="panel lift flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0"><b>{b.property.title}</b><span className="block text-sm text-mute">{b.code}, {date(b.checkIn)} đến {date(b.checkOut)}{showGuest && `, ${b.guest.fullName}`}</span></span>
        <span className="flex items-center gap-3"><span className="text-sm">{money(b.total)}</span><StatusTag status={b.status} /></span>
      </Link></li>
    ))}</ul>
  );
}
