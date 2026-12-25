'use client';
import { useEffect, useRef, useState } from 'react';
import { money } from '@/lib/format';
import type { Criterion } from '@/lib/types';
import { Count } from './count';
import { DateRange } from './date-range';
import type { useFilters } from './filters';
import { Select } from './select';

type Filters = ReturnType<typeof useFilters>;
/** Tiện ích hay dùng, hiện sẵn ngoài hộp bộ lọc. Các tiện ích còn lại nằm sau nút "Thêm". */
const QUICK = ['pool', 'bbq', 'karaoke', 'kids_area', 'sea_view'];
/** Đã có chỗ riêng trên thanh chuyến đi, hoặc không phải tiêu chí lọc */
const TRIP = ['city', 'guests', 'checkIn', 'checkOut', 'page', 'sort'];

function Guests({ f }: { f: Filters }) {
  const now = f.get('guests');
  const [value, setValue] = useState(now);
  const latest = useRef(f);
  latest.current = f;
  useEffect(() => setValue(now), [now]);
  // Chờ khách bấm hoặc gõ xong rồi mới tìm
  useEffect(() => {
    if (value === now) return;
    const timer = setTimeout(() => latest.current.set('guests', value), 400);
    return () => clearTimeout(timer);
  }, [value, now]);
  return <Count label="Số khách" hideLabel max={60} unit="khách" placeholder="Số khách" value={value} onChange={setValue} />;
}

/** Bước 1: đi đâu, khi nào, mấy người. Bám trên cùng khi cuộn ở màn hình rộng. */
export function TripBar({ f, open }: { f: Filters; open: () => void }) {
  const cities = f.catalogue?.criteria.find((c) => c.key === 'city')?.options ?? [];
  const extra = new Set([...new URLSearchParams(f.raw)].filter(([k, v]) => v && !TRIP.includes(k)).map(([k, v]) => k + v)).size;
  return (
    <div role="group" aria-label="Chuyến đi" className="grid grid-cols-2 gap-2 rounded-3xl bg-white p-2.5 shadow-mid lg:grid-cols-[1.3fr_1fr_1fr_1.1fr_auto] lg:rounded-full lg:[&_.field]:rounded-full lg:[&_.field]:px-4">
      <Select className="min-w-0 max-lg:order-1" label="Nơi đến" hideLabel value={f.get('city')} onChange={(v) => f.set('city', v)} options={[{ value: '', label: 'Đi đâu cũng được' }, ...cities]} />
      <div className="contents max-lg:[&>*]:order-3"><DateRange hideLabels names={['checkIn', 'checkOut']} from={f.get('checkIn')} to={f.get('checkOut')} onChange={(checkIn, checkOut) => f.patch({ checkIn, checkOut })} /></div>
      <div className="min-w-0 max-lg:order-2"><Guests f={f} /></div>
      <button type="button" className="btn gap-2 max-lg:order-4 max-lg:col-span-2" disabled={!f.catalogue} onClick={open}>
        <svg viewBox="0 0 20 20" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M2 6h8M15 6h3M2 14h3M10 14h8" /><circle cx="12.5" cy="6" r="2.3" /><circle cx="7.5" cy="14" r="2.3" /></svg>
        Bộ lọc{extra > 0 && ` (${extra})`}
      </button>
    </div>
  );
}

/** Bước 2: các nhóm chọn nhanh, mỗi nhóm một hàng có nhãn. Lấy nhóm và nhãn từ khai báo tiêu chí của API.
    Trên điện thoại các nhóm này nằm trong hộp Bộ lọc, ở ngoài chỉ hiện tiêu chí đang chọn. */
export function QuickFilters({ f, open }: { f: Filters; open: () => void }) {
  const all = f.catalogue?.criteria ?? [];
  const single = all.filter((c) => c.kind === 'select' && c.section === all[0]?.section);
  const amenities = all.find((c) => c.key === 'amenities');
  const outside = (c: string, v: string) => single.some((s) => s.key === c) || (c === 'amenities' && QUICK.includes(v));
  const chosen = [...new URLSearchParams(f.raw)].filter(([k, v]) => v && !TRIP.includes(k));

  const name = (k: string, v: string) => {
    if (k === 'place') return `Gần ${f.catalogue?.places.find((p) => p.key === v)?.label ?? v}`;
    const c: Criterion | undefined = all.find((x) => x.key === k);
    if (!c) return v;
    if (c.kind !== 'number') return c.options?.find((o) => o.value === v)?.label ?? v;
    return `${c.label.replace(/ \(.*/, '')}: ${/Price/.test(k) ? money(Number(v)) : v}`;
  };
  const line = 'grid grid-cols-[9.5rem_1fr] items-center gap-x-3';
  return (
    <div className="mt-4">
      {all.length > 0 && <div className="hidden gap-2.5 sm:grid">
        {single.map((c) => <div key={c.key} role="group" aria-label={c.label} className={line}><span className="font-semibold">{c.label}</span><div className="flex flex-wrap gap-2">{c.options?.map((o) => <button key={o.value} type="button" className="chip" aria-pressed={f.get(c.key) === o.value} onClick={() => f.set(c.key, f.get(c.key) === o.value ? '' : o.value)}>{o.label}</button>)}</div></div>)}
        {amenities && <div role="group" aria-label={amenities.label} className={line}><span className="font-semibold">{amenities.label}</span><div className="flex flex-wrap gap-2">{amenities.options?.filter((o) => QUICK.includes(o.value)).map((o) => <button key={o.value} type="button" className="chip" aria-pressed={f.all('amenities').includes(o.value)} onClick={() => f.toggle('amenities', o.value)}>{o.label}</button>)}<button type="button" onClick={open} className="min-h-11 rounded-full px-3 font-medium text-sea underline underline-offset-4 hover:bg-white">Thêm tiện ích</button></div></div>}
      </div>}
      {chosen.length > 0 && all.length > 0 && <div role="group" aria-label="Tiêu chí đang chọn" className="flex flex-wrap items-center gap-2 sm:mt-3">
        {chosen.map(([k, v]) => <button key={k + v} type="button" aria-label={`Bỏ ${name(k, v)}`} onClick={() => (f.all(k).length > 1 ? f.toggle(k, v) : f.set(k, ''))} className={`inline-flex min-h-11 items-center gap-2 rounded-full border border-cadet bg-foam px-3.5 text-sm font-medium hover:border-sea hover:bg-pale sm:min-h-9 ${outside(k, v) ? 'sm:hidden' : ''}`}>{name(k, v)}<span aria-hidden="true" className="text-base leading-none">×</span></button>)}
        <button type="button" className="min-h-11 rounded-full px-2 text-sm font-semibold text-coral-ink underline underline-offset-4 sm:min-h-9" onClick={() => f.replace(new URLSearchParams([...new URLSearchParams(f.raw)].filter(([k]) => TRIP.includes(k) && k !== 'page')))}>Bỏ hết tiêu chí</button>
      </div>}
    </div>
  );
}
