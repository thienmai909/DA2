'use client';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { api, errorText } from '@/lib/api';
import { money } from '@/lib/format';
import { digits, group } from '@/lib/text';
import type { AdminHome } from '@/lib/types';
import { Popup } from './popup';

/** Giá trong danh sách căn. Bấm vào là sửa được tại chỗ, Enter để lưu, Esc để thôi. */
export function PriceEdit({ home, saved }: { home: AdminHome; saved: (note: string) => void }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={button} type="button" aria-haspopup="dialog" aria-expanded={open} aria-label={`Sửa giá ${home.title}, đang là ${money(home.basePrice)}`} onClick={() => setOpen(!open)}
        className="-mr-2 inline-grid min-h-11 content-center justify-items-end rounded-xl px-2 py-1 hover:bg-pale aria-expanded:bg-pale">
        <span className="inline-flex items-center gap-1.5 font-semibold">{money(home.basePrice)}<svg viewBox="0 0 20 20" aria-hidden="true" className="size-4 text-sea" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m4 16 .8-3.4L13.2 4.2a1.6 1.6 0 0 1 2.3 0l.3.3a1.6 1.6 0 0 1 0 2.3L7.4 15.2 4 16Z" /></svg></span>
        {home.weekendPrice !== null && <span className="text-sm text-mute">Cuối tuần {money(home.weekendPrice)}</span>}
      </button>
      {open && <Popup anchor={button} align="end" label={`Sửa giá ${home.title}`} onClose={() => setOpen(false)} className="w-76"><Form home={home} close={() => { setOpen(false); button.current?.focus(); }} saved={saved} /></Popup>}
    </>
  );
}
function Form({ home, close, saved }: { home: AdminHome; close: () => void; saved: (note: string) => void }) {
  const [base, setBase] = useState(String(home.basePrice));
  const [weekend, setWeekend] = useState(home.weekendPrice === null ? '' : String(home.weekendPrice));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const first = useRef<HTMLInputElement>(null);
  // Khung mở xong mới nhận tiêu điểm được, nên không dùng autoFocus
  useEffect(() => first.current?.select(), []);
  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    try { await api(`/properties/${home.id}`, { method: 'PATCH', body: { basePrice: Number(base), weekendPrice: weekend ? Number(weekend) : null } }); close(); saved(`Đã lưu giá ${home.title}`); } catch (err) { setError(errorText(err)); setBusy(false); }
  }
  return (
    <form onSubmit={save} className="grid gap-3 p-4 text-left">
      <label><span className="label">Giá ngày thường (₫)</span><input ref={first} className="field" inputMode="numeric" value={group(base)} onChange={(e) => setBase(digits(e.target.value))} /></label>
      <label><span className="label">Giá thứ Sáu, thứ Bảy (₫)</span><input className="field" inputMode="numeric" value={group(weekend)} placeholder="Bằng ngày thường" onChange={(e) => setWeekend(digits(e.target.value))} /></label>
      {error && <p role="alert" className="text-sm text-coral-ink">{error}</p>}
      <div className="flex justify-end gap-2"><button type="button" className="btn-quiet" onClick={close}>Hủy</button><button className="btn" disabled={busy || !base}>Lưu giá</button></div>
    </form>
  );
}
