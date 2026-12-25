'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, type ReactNode, type RefObject, useState } from 'react';
import { useSearch } from '@/lib/search';
import { digits, group } from '@/lib/text';
import { TRIP_KEYS } from '@/lib/trip';
import type { Catalogue, Criterion } from '@/lib/types';
import { Count } from './count';
import { Select } from './select';

/** Bộ lọc nằm trên địa chỉ trang, nên quay lại hay gửi liên kết vẫn giữ nguyên. */
export function useFilters() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const raw = params.toString();
  const go = (p: URLSearchParams) => router.replace(`${path}?${p}`, { scroll: false });
  /** Đổi bộ lọc thì về trang kết quả đầu tiên */
  const edit = (change: (p: URLSearchParams) => void) => { const p = new URLSearchParams(raw); change(p); p.delete('page'); go(p); };
  return {
    ...useSearch(raw), raw,
    get: (k: string) => params.get(k) ?? '',
    all: (k: string) => params.getAll(k),
    set: (k: string, v: string) => edit((p) => (v ? p.set(k, v) : p.delete(k))),
    patch: (values: Record<string, string>) => edit((p) => { for (const [k, v] of Object.entries(values)) if (v) p.set(k, v); else p.delete(k); }),
    toggle: (k: string, v: string) => edit((p) => {
      const now = p.getAll(k);
      p.delete(k);
      for (const x of now.includes(v) ? now.filter((y) => y !== v) : [...now, v]) p.append(k, x);
    }),
    replace: go,
    page: (n: number) => { const p = new URLSearchParams(raw); p.set('page', String(n)); router.push(`${path}?${p}`); },
  };
}
type Filters = ReturnType<typeof useFilters>;
const PRICES = ['minPrice', 'maxPrice'];
const KM = ['1', '3', '5', '10', '20', '50'];

/** Chọn bằng chip. single: bấm chip khác thì chip cũ tự bỏ, bấm lại chip đang chọn thì bỏ chọn. */
function Picks({ name, options, chosen, single }: { name: string; options: { value: string; label: string }[]; chosen: string[]; single?: boolean }) {
  const alone = (box: HTMLInputElement) => { if (single && box.checked) for (const x of box.form!.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)) if (x !== box) x.checked = false; };
  return <div className="flex flex-wrap gap-2">{options.map((o) => <label key={o.value} className="pick"><input type="checkbox" className="sr-only" name={name} value={o.value} defaultChecked={chosen.includes(o.value)} onChange={(e) => alone(e.target)} />{o.label}</label>)}</div>;
}
/** Ô tiền có dấu chấm ngăn hàng nghìn; giá trị gửi đi là số thuần. */
function Price({ c, start }: { c: Criterion; start: string }) {
  const [value, setValue] = useState(digits(start));
  return <label className="min-w-0"><span className="label">{c.key === 'minPrice' ? 'Từ' : 'Đến'}</span><span className="relative block"><input className="field pr-8!" inputMode="numeric" autoComplete="off" placeholder={c.key === 'minPrice' ? '0' : 'Không giới hạn'} value={group(value)} onChange={(e) => setValue(digits(e.target.value).slice(0, 8))} /><span aria-hidden="true" className="absolute inset-y-0 right-3 grid place-items-center text-mute">₫</span></span><input type="hidden" name={c.key} value={value && String(Math.min(Number(value), c.max ?? Infinity))} /></label>;
}
function Field({ c, f }: { c: Criterion; f: Filters }) {
  if (c.kind !== 'number') return <Group title={c.label}><Picks name={c.key} options={c.options ?? []} chosen={f.all(c.key)} single={c.kind === 'select'} /></Group>;
  return <Count label={c.label} name={c.key} min={c.min} max={c.max ?? 99} start={f.get(c.key)} placeholder="Tùy ý" />;
}
const Group = ({ title, children }: { title: string; children: ReactNode }) => <fieldset className="min-w-0"><legend className="mb-2.5 font-display text-lg font-bold">{title}</legend>{children}</fieldset>;

function Form({ f, catalogue, close }: { f: Filters; catalogue: Catalogue; close: () => void }) {
  // Nơi đến, ngày ở và số khách nằm trên thanh chuyến đi, hộp này giữ nguyên chúng
  const criteria = catalogue.criteria.filter((c) => !(TRIP_KEYS as string[]).includes(c.key));
  const prices = criteria.filter((c) => PRICES.includes(c.key));
  const far = criteria.find((c) => c.needsCenter);
  const counts = criteria.filter((c) => c.kind === 'number' && c !== far && !prices.includes(c));
  const trip = () => new URLSearchParams([...new URLSearchParams(f.raw)].filter(([k]) => (TRIP_KEYS as string[]).includes(k) || k === 'sort'));
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const p = trip();
    for (const [k, v] of new FormData(e.currentTarget)) if (v) p.append(k, String(v));
    f.replace(p);
    close();
  }
  return (
    <form onSubmit={submit} className="grid grid-cols-1 gap-7 p-5 sm:p-7">
      <div className="flex items-center justify-between"><h2>Bộ lọc</h2><button type="button" aria-label="Đóng bộ lọc" title="Đóng" className="-mr-2 grid size-11 place-items-center rounded-full text-sea hover:bg-foam" onClick={close}><svg viewBox="0 0 20 20" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="m5 5 10 10M15 5 5 15" /></svg></button></div>
      {criteria.filter((c) => c.kind === 'select').map((c) => <Field key={c.key} c={c} f={f} />)}
      {prices.length > 0 && <Group title="Giá một đêm"><div className="grid grid-cols-2 gap-3">{prices.map((c) => <Price key={c.key} c={c} start={f.get(c.key)} />)}</div></Group>}
      {counts.length > 0 && <Group title="Phòng"><div className="grid gap-3 sm:grid-cols-2">{counts.map((c) => <Field key={c.key} c={c} f={f} />)}</div></Group>}
      {criteria.filter((c) => c.kind === 'multi').map((c) => <Field key={c.key} c={c} f={f} />)}
      <Group title="Khoảng cách"><div className="grid gap-3 sm:grid-cols-2"><Select label="Gần nơi nào" name="place" defaultValue={f.get('place')} options={[{ value: '', label: 'Không chọn' }, ...catalogue.places.map((p) => ({ value: p.key, label: p.label }))]} />{far && <Select label="Cách tối đa" name={far.key} defaultValue={f.get(far.key)} options={[{ value: '', label: 'Không giới hạn' }, ...[...new Set([...KM, ...(f.get(far.key) ? [f.get(far.key)] : [])])].map((v) => ({ value: v, label: `${Number(v).toLocaleString('vi-VN')} km` }))]} />}</div></Group>
      <div className="sticky bottom-0 -mx-5 -mb-5 flex gap-3 border-t border-line bg-card p-4 sm:-mx-7 sm:-mb-7"><button className="btn-go flex-1">Xem kết quả</button><button type="button" className="btn-quiet" onClick={() => { f.replace(trip()); close(); }}>Xóa hết</button></div>
    </form>
  );
}

/** Hộp thoại chứa toàn bộ tiêu chí, tự dựng theo danh mục của API. */
export function FilterDialog({ f, box }: { f: Filters; box: RefObject<HTMLDialogElement | null> }) {
  const close = () => box.current?.close();
  return <dialog ref={box} className="sheet" aria-label="Bộ lọc" onClick={(e) => { if (e.target === box.current) close(); }}>{f.catalogue && <Form key={f.raw} f={f} catalogue={f.catalogue} close={close} />}</dialog>;
}
