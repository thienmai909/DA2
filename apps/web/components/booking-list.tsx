'use client';
import Link from 'next/link';
import { type ReactNode, useState } from 'react';
import { date, money, span } from '@/lib/format';
import { plain } from '@/lib/text';
import type { Booking, BookingStatus } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { Photo } from './photo';
import { Empty, ErrorNote, Loading, Pages, StatusTag } from './ui';

/** Đơn của khách hoặc của chủ nhà. area: khu vực đang xem, để trang chi tiết mở đúng chỗ. */
export function BookingList({ path, area = '', empty, showGuest, children }: { path: string; area?: '' | '/host'; empty: string; showGuest?: boolean; /** Nút gợi ý khi chưa có đơn */ children?: ReactNode }) {
  const { data, error } = useLoad<Booking[]>(path, true);
  if (error) return <ErrorNote text={error} />;
  if (!data) return <Loading rows={3} />;
  if (!data.length) return <Empty text={empty}>{children}</Empty>;
  return (
    <ul className="grid gap-3">{data.map((b) => (
      <li key={b.id} className="rise"><Link href={`${area}/bookings/${b.id}`} className="lift flex items-center gap-4 rounded-3xl border-line bg-card in-data-viva:rounded-[18px] in-data-viva:border p-3 pr-4 sm:pr-6">
        <span className="relative size-18 shrink-0 overflow-hidden rounded-2xl bg-foam sm:size-20"><Photo src={b.property.cover} sizes="80px" /></span>
        <span className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-x-6 gap-y-2">
          <span className="min-w-0"><b className="block font-display text-xl leading-tight">{b.property.title}</b><span className="block">{span(b.checkIn, b.checkOut)}</span><span className="block text-sm text-mute">{showGuest && `${b.guest.fullName}, `}{b.guests}&nbsp;khách, mã {b.code}</span></span>
          <span className="flex flex-wrap items-center gap-x-4 gap-y-1"><b className="whitespace-nowrap">{money(b.total)}</b><StatusTag status={b.status} guest={!area} /></span>
        </span>
      </Link></li>
    ))}</ul>
  );
}

const GROUPS: [string, BookingStatus[]][] = [['Tất cả', []], ['Chờ hoàn tiền', ['REFUND_PENDING']], ['Chờ xác nhận', ['DEPOSIT_PAID']], ['Chờ đặt cọc', ['PENDING_DEPOSIT']], ['Sắp tới và đang ở', ['CONFIRMED', 'CHECKED_IN']], ['Hoàn thành', ['COMPLETED']], ['Đã đóng', ['CANCELLED', 'EXPIRED', 'REFUNDED']]];
const SIZE = 20;
/** Lựa chọn đang xem được giữ lại khi mở một đơn rồi quay về */
const view = { group: 0, text: '', page: 1 };

export function BookingTable({ start }: { start?: string }) {
  const { data, error } = useLoad<Booking[]>('/admin/bookings', true);
  const [{ group, text, page }, setView] = useState(() => { const at = GROUPS.findIndex(([, s]) => s.includes(start as BookingStatus)); if (at > 0) Object.assign(view, { group: at, text: '', page: 1 }); return { ...view }; });
  const set = (p: Partial<typeof view>) => setView((v) => Object.assign(view, { ...v, page: 1, ...p }) && { ...view });
  const words = plain(text).split(' ').filter(Boolean);
  const found = (data ?? []).filter((b) => { const all = plain(`${b.code} ${b.property.title} ${b.property.city} ${b.guest.fullName} ${b.property.host.fullName}`); return words.every((w) => all.includes(w)); });
  const inGroup = (i: number) => found.filter((b) => !i || GROUPS[i]![1].includes(b.status));
  const rows = inGroup(group);
  if (error) return <ErrorNote text={error} />;
  if (!data) return <Loading />;
  if (!data.length) return <Empty text="Chưa có đơn nào. Đơn sẽ hiện ở đây ngay khi khách đặt phòng." />;
  return (
    <>
      <div role="group" aria-label="Trạng thái đơn" className="mb-4 flex flex-wrap gap-2">{GROUPS.map(([name], i) => { const n = inGroup(i).length; return (n > 0 || i === group || !i) && <button key={name} type="button" className="chip" aria-pressed={group === i} onClick={() => set({ group: i })}>{name}<span className="ml-2 text-sm opacity-80">{n}</span></button>; })}</div>
      <label className="mb-4 block max-w-md"><span className="label">Tìm đơn</span><input type="search" className="field" value={text} placeholder="Mã đơn, tên khách, căn nhà, chủ nhà" onChange={(e) => set({ text: e.target.value })} /></label>
      {!rows.length ? <Empty text="Không có đơn nào khớp với lựa chọn này." /> : <table className="data"><thead><tr><th>Đơn</th><th>Căn nhà</th><th>Ngày ở</th><th className="num">Tổng tiền</th><th>Trạng thái</th></tr></thead>
        <tbody>{rows.slice((page - 1) * SIZE, page * SIZE).map((b) => (
          <tr key={b.id}><td><span><Link className="font-semibold underline decoration-cadet underline-offset-4 hover:text-sea" href={`/admin/bookings/${b.id}`}>{b.code}</Link><span className="block text-sm text-mute">{b.guest.fullName}, {b.guests}&nbsp;khách</span></span></td>
            <td data-label="Căn nhà"><span className="max-md:text-right">{b.property.title}<span className="block text-sm text-mute">{b.property.host.fullName}</span></span></td><td data-label="Ngày ở" className="md:whitespace-nowrap"><span className="max-md:text-right">{date(b.checkIn)}<span className="block text-sm text-mute">{b.nights} đêm</span></span></td>
            <td data-label="Tổng tiền" className="num">{money(b.total)}</td><td data-label="Trạng thái"><StatusTag status={b.status} /></td></tr>))}</tbody></table>}
      <Pages page={page} total={rows.length} size={SIZE} go={(p) => { set({ page: p }); scrollTo(0, 0); }} />
      {data.length >= 500 && <p className="mt-3 text-sm text-mute">Đang hiện 500 đơn mới nhất.</p>}
    </>
  );
}
