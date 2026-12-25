'use client';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, type RefObject, useState } from 'react';
import { addDays, todayIso } from '@/lib/format';
import { useSearch } from '@/lib/search';
import type { Catalogue, Criterion } from '@/lib/types';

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
  return (
    <label className="flex flex-col justify-end"><span className="label">{c.label}</span>
      {c.kind === 'number' ? <input className="field" type="number" inputMode="numeric" autoComplete="off" name={c.key} min={c.min} max={c.max} step={c.step} defaultValue={f.get(c.key)} />
        : <select className="field" name={c.key} defaultValue={f.get(c.key)}><option value="">Không chọn</option>{c.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>}
    </label>
  );
}

function Form({ f, catalogue, close }: { f: Filters; catalogue: Catalogue; close: () => void }) {
  const [checkIn, setCheckIn] = useState(f.get('checkIn'));
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const p = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) if (v) p.append(k, String(v));
    f.replace(p);
    close();
  }
  return (
    <form onSubmit={submit} className="grid gap-7 p-5 sm:p-7">
      <div className="flex items-center justify-between"><h2>Bộ lọc</h2><button type="button" className="btn-quiet" onClick={close}>Đóng</button></div>
      <div className="grid grid-cols-2 gap-4">
        <label><span className="label">Nhận phòng</span><input className="field" type="date" name="checkIn" min={todayIso()} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} /></label>
        <label><span className="label">Trả phòng</span><input className="field" type="date" name="checkOut" min={addDays(checkIn || todayIso(), 1)} defaultValue={f.get('checkOut')} required={!!checkIn} /></label>
      </div>
      {[...new Set(catalogue.criteria.map((c) => c.section))].map((s) => <fieldset key={s} className="grid grid-cols-2 gap-4"><legend className="mb-3 font-display text-xl font-bold">{s}</legend>{catalogue.criteria.filter((c) => c.section === s).map((c) => <Field key={c.key} c={c} f={f} />)}</fieldset>)}
      <label><span className="label">Tính khoảng cách từ</span><select className="field" name="place" defaultValue={f.get('place')}><option value="">Không chọn</option>{catalogue.places.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select></label>
      {f.get('sort') && <input type="hidden" name="sort" value={f.get('sort')} />}
      <div className="sticky bottom-0 -mx-5 -mb-5 flex gap-3 border-t border-line bg-white p-4 sm:-mx-7 sm:-mb-7"><button className="btn-go flex-1">Xem kết quả</button><button type="button" className="btn-quiet" onClick={() => { f.replace(new URLSearchParams()); close(); }}>Xóa hết</button></div>
    </form>
  );
}

/** Hộp thoại chứa toàn bộ tiêu chí, tự dựng theo danh mục của API. */
export function FilterDialog({ f, box }: { f: Filters; box: RefObject<HTMLDialogElement | null> }) {
  const close = () => box.current?.close();
  return <dialog ref={box} className="sheet" aria-label="Bộ lọc" onClick={(e) => { if (e.target === box.current) close(); }}>{f.catalogue && <Form key={f.raw} f={f} catalogue={f.catalogue} close={close} />}</dialog>;
}
