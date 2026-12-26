'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { money } from '@/lib/format';
import { placeOf, useSearch } from '@/lib/search';
import { TRIP_KEYS } from '@/lib/trip';
import type { Criterion, Option } from '@/lib/types';
import { Budget } from './range';
import { Select } from './select';

/** Bộ lọc nằm trên địa chỉ trang, nên quay lại hay gửi liên kết vẫn giữ nguyên.
    now là lựa chọn mới nhất: ô vừa bấm đổi ngay, không chờ địa chỉ trang cập nhật, và bấm liên tiếp nhiều ô không mất ô nào. */
export function useFilters() {
  const raw = useSearchParams().toString();
  const router = useRouter();
  const path = usePathname();
  const [now, setNow] = useState(raw);
  const latest = useRef(raw);
  const sent = useRef<string | null>(null);
  useEffect(() => {
    // Địa chỉ của lần bấm trước tới sau lần bấm mới thì bỏ qua
    if (sent.current !== null && sent.current !== raw) return;
    sent.current = null;
    latest.current = raw;
    setNow(raw);
  }, [raw]);
  const go = (p: URLSearchParams) => { const q = p.toString(); if (q === latest.current) return; latest.current = q; sent.current = q; setNow(q); router.replace(q ? `${path}?${q}` : path, { scroll: false }); };
  // Bấm quay lại giữa lúc đang chờ thì lấy theo địa chỉ thật
  useEffect(() => { const back = () => { sent.current = null; }; addEventListener('popstate', back); return () => removeEventListener('popstate', back); }, []);
  /** Đổi bộ lọc thì về trang kết quả đầu tiên */
  const edit = (change: (p: URLSearchParams) => void) => { const p = new URLSearchParams(latest.current); change(p); p.delete('page'); go(p); };
  const params = new URLSearchParams(now);
  return {
    ...useSearch(raw), raw, now,
    get: (k: string) => params.get(k) ?? '',
    all: (k: string) => params.getAll(k),
    set: (k: string, v: string) => edit((p) => (v ? p.set(k, v) : p.delete(k))),
    patch: (values: Record<string, string>) => edit((p) => { for (const [k, v] of Object.entries(values)) if (v) p.set(k, v); else p.delete(k); }),
    toggle: (k: string, v: string) => edit((p) => {
      const old = p.getAll(k);
      p.delete(k);
      for (const x of old.includes(v) ? old.filter((y) => y !== v) : [...old, v]) p.append(k, x);
    }),
    /** Bỏ hết tiêu chí, giữ chuyến đi và cách sắp xếp */
    clear: () => edit((p) => { for (const k of new Set(p.keys())) if (!KEEP.includes(k)) p.delete(k); }),
    page: (n: number) => { const p = new URLSearchParams(raw); p.set('page', String(n)); router.push(`${path}?${p}`); },
  };
}
export type Filters = ReturnType<typeof useFilters>;

/** Đã có chỗ riêng trên thanh chuyến đi, hoặc không phải tiêu chí lọc */
const KEEP: string[] = [...TRIP_KEYS, 'page', 'sort', 'ads', 'xem'];
const FROM = ['1000000', '2000000', '3000000', '5000000', '8000000'];
export const KM = ['1', '3', '5', '10', '20', '50'];
const SHOWN = 7;
const picked = (f: Filters) => [...new Map([...new URLSearchParams(f.now)].filter(([k, v]) => v && !KEEP.includes(k)).map((x) => [x.join('='), x])).values()];
export const countPicked = (f: Filters) => picked(f).length;

const Group = ({ title, open, children }: { title: string; open?: boolean; children: ReactNode }) => <details open={open} className="fold border-b border-line py-1 last:border-0"><summary>{title}</summary><div role="group" aria-label={title} className="pb-3">{children}</div></details>;
const Opt = ({ label, on, one, act }: { label: string; on: boolean; one?: boolean; act: () => void }) => <label className="opt"><input type="checkbox" data-one={one ? '' : undefined} checked={on} onChange={act} />{label}</label>;

function Many({ options, chosen, act }: { options: Option[]; chosen: string[]; act: (v: string) => void }) {
  const [all, setAll] = useState(false);
  // Mục đang chọn luôn hiện, dù nằm ngoài nhóm đầu
  const shown = all ? options : options.filter((o, i) => i < SHOWN || chosen.includes(o.value));
  return <>{shown.map((o) => <Opt key={o.value} label={o.label} on={chosen.includes(o.value)} act={() => act(o.value)} />)}{options.length > SHOWN && <button type="button" aria-expanded={all} className="min-h-11 font-bold text-sea underline-offset-4 hover:underline" onClick={() => setAll(!all)}>{all ? 'Thu gọn' : `Xem đủ ${options.length} tiện ích`}</button>}</>;
}

/** Toàn bộ tiêu chí, tự dựng theo danh mục của API. Bấm là lọc ngay. Dùng ở cột trái trên máy tính và khung trượt trên điện thoại. */
export function FilterPanel({ f }: { f: Filters }) {
  const list = (f.catalogue?.criteria ?? []).filter((c) => !(TRIP_KEYS as string[]).includes(c.key));
  const max = list.find((c) => c.key === 'maxPrice'), min = list.find((c) => c.key === 'minPrice'), far = list.find((c) => c.needsCenter);
  const one = (c: Criterion) => <Group key={c.key} title={c.label} open>{c.options?.map((o) => { const on = f.get(c.key) === o.value; return <Opt key={o.value} one label={o.label} on={on} act={() => f.set(c.key, on ? '' : o.value)} />; })}</Group>;
  const rest = list.filter((c) => c.kind === 'number' && c !== max && c !== min && c !== far);
  const from = f.get('minPrice');
  return (
    <>
      {(max || min) && <div className="grid gap-3 border-b border-line pb-4">
        {max && <Budget value={f.get('maxPrice')} onChange={(v) => f.patch({ maxPrice: v, ...(v && Number(from) > Number(v) && { minPrice: '' }) })} />}
        {min && <Select label="Giá từ" value={from} onChange={(v) => f.patch({ minPrice: v, ...(f.get('maxPrice') && Number(v) > Number(f.get('maxPrice')) && { maxPrice: '' }) })} options={[{ value: '', label: 'Mức nào cũng được' }, ...[...new Set([...FROM, ...(from ? [from] : [])])].map((v) => ({ value: v, label: money(Number(v)) }))]} />}
      </div>}
      {list.filter((c) => c.kind === 'multi').map((c) => <Group key={c.key} title={c.label} open><Many options={c.options ?? []} chosen={f.all(c.key)} act={(v) => f.toggle(c.key, v)} /></Group>)}
      {rest.map((c) => <Group key={c.key} title={c.label} open><div className="flex flex-wrap gap-2">{['', ...Array.from({ length: Math.min(6, c.max ?? 6) }, (_, i) => String(i + 1))].map((v) => <button key={v} type="button" className="chip min-w-11 justify-center px-3!" aria-pressed={f.get(c.key) === v} onClick={() => f.set(c.key, v)}>{v || 'Tùy ý'}</button>)}</div></Group>)}
      {list.filter((c) => c.kind === 'select').map(one)}
      {!!f.catalogue?.places.length && <Group title="Khoảng cách" open={!!f.get('place')}><div className="grid gap-3">
        <Select label="Gần nơi nào" value={f.get('place')} onChange={(v) => f.patch({ place: v, ...(!v && far && { [far.key]: '' }) })} options={[{ value: '', label: 'Không chọn' }, ...(f.get('place').includes(',') ? [{ value: f.get('place'), label: 'Điểm bạn chọn trên bản đồ' }] : []), ...f.catalogue.places.map((p) => ({ value: p.key, label: p.label }))]} />
        {far && f.get('place') && <Select label="Cách tối đa" value={f.get(far.key)} onChange={(v) => f.set(far.key, v)} options={[{ value: '', label: 'Không giới hạn' }, ...[...new Set([...KM, ...(f.get(far.key) ? [f.get(far.key)] : [])])].map((v) => ({ value: v, label: `${Number(v).toLocaleString('vi-VN')} km` }))]} />}
      </div></Group>}
    </>
  );
}

/** Các tiêu chí đang chọn, bấm để bỏ từng cái */
export function Chosen({ f }: { f: Filters }) {
  const all = f.catalogue?.criteria;
  const chosen = picked(f);
  if (!all || !chosen.length) return null;
  const name = (k: string, v: string) => {
    if (k === 'place') return `Gần ${placeOf(v, f.catalogue?.places ?? [])?.label ?? v}`;
    const c = all.find((x) => x.key === k);
    if (!c) return v;
    if (c.kind !== 'number') return c.options?.find((o) => o.value === v)?.label ?? v;
    return /Price/.test(k) ? `${k === 'minPrice' ? 'Từ' : 'Đến'} ${money(Number(v))}` : c.needsCenter ? `Trong ${Number(v).toLocaleString('vi-VN')} km` : `${c.label} ${v}`;
  };
  const drop = (k: string, v: string) => (f.all(k).length > 1 ? f.toggle(k, v) : k === 'place' ? f.patch({ place: '', radiusKm: '' }) : f.set(k, ''));
  return (
    <div role="group" aria-label="Tiêu chí đang chọn" className="flex flex-wrap items-center gap-2">
      {chosen.map(([k, v]) => <button key={k + v} type="button" aria-label={`Bỏ ${name(k, v)}`} onClick={() => drop(k, v)} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-pale px-4 text-sm hover:bg-line md:min-h-10">{name(k, v)}<span aria-hidden="true" className="text-xl leading-none">×</span></button>)}
      <button type="button" className="min-h-11 px-2 font-bold text-sea underline underline-offset-4 md:min-h-10" onClick={f.clear}>Xóa hết</button>
    </div>
  );
}
