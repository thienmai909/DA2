'use client';
import { DateRange } from '@/components/date-range';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { HostAds } from '@/components/ads';
import { HostEarnings } from '@/components/earnings';
import { BookingList } from '@/components/booking-list';
import { Require } from '@/components/session';
import { Photo } from '@/components/photo';
import { Empty, ErrorNote, HomeTag, Loading } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { date, money } from '@/lib/format';
import type { Property, Range } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

function Blocks({ id }: { id: string }) {
  const { data, error: loadError, reload } = useLoad<(Range & { id: string; note: string })[]>(`/properties/${id}/blocks`);
  const calendar = useLoad<Range[]>(`/properties/${id}/calendar`);
  const [error, setError] = useState('');
  async function run(work: Promise<unknown>) { try { await work; setError(''); reload(); calendar.reload(); } catch (e) { setError(errorText(e)); } }
  function add(e: FormEvent<HTMLFormElement>) { e.preventDefault(); void run(api(`/properties/${id}/blocks`, { body: Object.fromEntries(new FormData(e.currentTarget)) })); }
  return (
    <div className="mt-3 grid gap-3">
      {data?.map((b) => <p key={b.id} className="flex items-center justify-between gap-2 text-sm">{date(b.startDate)} đến {date(b.endDate)}{b.note && `, ${b.note}`}<button className="btn-quiet" onClick={() => run(api(`/properties/${id}/blocks/${b.id}`, { method: 'DELETE' }))}>Mở lại</button></p>)}
      <form onSubmit={add} className="flex flex-wrap items-end gap-2">
        <div className="grid w-full max-w-sm grid-cols-2 gap-2"><DateRange key={calendar.data?.length} names={['startDate', 'endDate']} labels={['Khóa từ ngày', 'Mở lại từ ngày']} say={['ngày bắt đầu khóa', 'ngày mở lại']} busy={calendar.data ?? []} required /></div>
        <label><span className="label">Ghi chú</span><input className="field" name="note" maxLength={200} /></label>
        <button className="btn">Khóa lịch</button>
      </form>
      <ErrorNote text={error || loadError} />
    </div>
  );
}
function Host() {
  const { data, error } = useLoad<Property[]>('/host/properties');
  const [open, setOpen] = useState('');
  return (
    <div className="grid gap-10 pt-8">
      <section className="grid gap-3">
        <div className="flex items-center justify-between gap-3"><h1>Nhà cho thuê</h1>{!!data?.length && <Link className="btn shrink-0" href="/host/properties/new">Đăng căn mới</Link>}</div>
        <ErrorNote text={error} />
        {!data && !error && <Loading rows={3} />}
        {data?.length === 0 && <Empty text="Bạn chưa đăng căn nào. Căn mới được duyệt trước khi hiện cho khách."><Link className="btn" href="/host/properties/new">Đăng căn đầu tiên</Link></Empty>}
        {data?.map((p) => <article key={p.id} className="rise rounded-3xl bg-card p-3 shadow-low"><div className="flex flex-wrap items-center gap-x-4 gap-y-3">
          <span className="relative size-18 shrink-0 overflow-hidden rounded-2xl bg-foam sm:size-20"><Photo src={p.media.find((m) => m.kind === 'IMAGE')?.url ?? null} sizes="80px" /></span>
          <div className="min-w-0 flex-1"><Link className="font-display text-xl leading-tight font-bold transition-colors hover:text-sea" href={`/properties/${p.id}`}>{p.title}</Link><p>{p.city}, <span className="whitespace-nowrap">{money(p.basePrice)} / đêm</span></p><p className="mt-1"><HomeTag status={p.status} /></p></div>
          <div className="flex gap-2 max-sm:w-full max-sm:*:flex-1 sm:pr-2"><Link className="btn-quiet" href={`/host/properties/${p.id}`}>Sửa</Link><button className="btn-quiet" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? '' : p.id)}>Khóa lịch</button></div></div>
          {open === p.id && <div className="mt-3 border-t border-line px-2 pb-2"><Blocks id={p.id} /></div>}</article>)}
      </section>
      <section className="grid gap-3"><h2 className="rise">Đơn đặt phòng</h2><BookingList path="/host/bookings" area="/host" showGuest empty="Chưa có đơn nào. Khi khách đặt, đơn hiện ở đây để bạn xác nhận." /></section>
      <HostEarnings />
      {data && data.length > 0 && <HostAds homes={data} />}
    </div>
  );
}
export default function Page() { return <Require role="HOST"><Host /></Require>; }
