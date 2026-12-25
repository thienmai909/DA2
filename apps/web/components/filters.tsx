'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import type { FormEvent, RefObject } from 'react';
import { useSearch } from '@/lib/search';
import { TRIP_KEYS } from '@/lib/trip';
import type { Catalogue, Criterion } from '@/lib/types';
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

function Field({ c, f }: { c: Criterion; f: Filters }) {
  if (c.kind === 'multi') return <div className="col-span-2 grid grid-cols-2 gap-x-4">{c.options?.map((o) => <label key={o.value} className="flex min-h-11 cursor-pointer items-center gap-2"><input type="checkbox" name={c.key} value={o.value} defaultChecked={f.all(c.key).includes(o.value)} />{o.label}</label>)}</div>;
  if (c.kind !== 'number') return <Select className="flex min-w-0 flex-col justify-end" label={c.label} name={c.key} defaultValue={f.get(c.key)} options={[{ value: '', label: 'Không chọn' }, ...(c.options ?? [])]} />;
  return (
    <label className="flex flex-col justify-end"><span className="label">{c.label}</span>
      <input className="field" type="number" inputMode="numeric" autoComplete="off" name={c.key} min={c.min} max={c.max} step={c.step} defaultValue={f.get(c.key)} />
    </label>
  );
}

function Form({ f, catalogue, close }: { f: Filters; catalogue: Catalogue; close: () => void }) {
  // Nơi đến, ngày ở và số khách nằm trên thanh chuyến đi, hộp này giữ nguyên chúng
  const criteria = catalogue.criteria.filter((c) => !(TRIP_KEYS as string[]).includes(c.key));
  const trip = () => new URLSearchParams([...new URLSearchParams(f.raw)].filter(([k]) => (TRIP_KEYS as string[]).includes(k) || k === 'sort'));
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const p = trip();
    for (const [k, v] of new FormData(e.currentTarget)) if (v) p.append(k, String(v));
    f.replace(p);
    close();
  }
  return (
    <form onSubmit={submit} className="grid gap-7 p-5 sm:p-7">
      <div className="flex items-center justify-between"><h2>Bộ lọc</h2><button type="button" className="btn-quiet" onClick={close}>Đóng</button></div>
      {[...new Set(criteria.map((c) => c.section))].map((s) => <fieldset key={s} className="grid grid-cols-2 gap-4"><legend className="mb-3 font-display text-xl font-bold">{s}</legend>{criteria.filter((c) => c.section === s).map((c) => <Field key={c.key} c={c} f={f} />)}</fieldset>)}
      <Select label="Tính khoảng cách từ" name="place" defaultValue={f.get('place')} options={[{ value: '', label: 'Không chọn' }, ...catalogue.places.map((p) => ({ value: p.key, label: p.label }))]} />
      <div className="sticky bottom-0 -mx-5 -mb-5 flex gap-3 border-t border-line bg-card p-4 sm:-mx-7 sm:-mb-7"><button className="btn-go flex-1">Xem kết quả</button><button type="button" className="btn-quiet" onClick={() => { f.replace(trip()); close(); }}>Xóa hết</button></div>
    </form>
  );
}

/** Hộp thoại chứa toàn bộ tiêu chí, tự dựng theo danh mục của API. */
export function FilterDialog({ f, box }: { f: Filters; box: RefObject<HTMLDialogElement | null> }) {
  const close = () => box.current?.close();
  return <dialog ref={box} className="sheet" aria-label="Bộ lọc" onClick={(e) => { if (e.target === box.current) close(); }}>{f.catalogue && <Form key={f.raw} f={f} catalogue={f.catalogue} close={close} />}</dialog>;
}
