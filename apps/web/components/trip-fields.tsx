'use client';
import { motion } from 'motion/react';
import { type FocusEvent, Fragment, type KeyboardEvent, type ReactNode, useEffect, useId, useRef, useState } from 'react';
import { citiesOf, type City, EMPTY, guestText, MAX_GUESTS, quickStays, stayText, type Trip } from '@/lib/trip';
import type { Catalogue } from '@/lib/types';
import { Calendar } from './calendar';
import { Photo } from './photo';
import { Drawer, Popup, usePhone, useWide } from './popup';

type Key = 'place' | 'stay' | 'people';
const icon = (d: ReactNode) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>;
const STEPS: { key: Key; label: string; empty: string; ask: string; align: 'start' | 'center' | 'end'; icon: ReactNode }[] = [
  { key: 'place', label: 'Nơi đến', empty: 'Đi đâu cũng được', ask: 'Bạn muốn đi đâu?', align: 'start', icon: icon(<><path d="M12 21.2c4.6-4.7 6.9-8.3 6.9-11.4a6.9 6.9 0 1 0-13.8 0c0 3.1 2.3 6.7 6.9 11.4Z" /><circle cx="12" cy="9.7" r="2.5" /></>) },
  { key: 'stay', label: 'Ngày ở', empty: 'Thêm ngày', ask: 'Bạn ở từ ngày nào?', align: 'center', icon: icon(<><rect x="3.5" y="5" width="17" height="15.5" rx="4" /><path d="M8 2.8v4M16 2.8v4M4 10h16" /></>) },
  { key: 'people', label: 'Khách', empty: 'Thêm khách', ask: 'Đoàn có mấy người?', align: 'end', icon: icon(<><circle cx="9" cy="8.2" r="3.7" /><path d="M2.6 20c.4-3.8 2.8-5.9 6.4-5.9s6 2.1 6.4 5.9M15.6 4.8a3.6 3.6 0 0 1 0 6.8M18 14.7c2 .8 3.2 2.6 3.5 5.3" /></>) },
];
export const SearchIcon = () => <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg>;

/**
 * Thanh chuyến đi: đi đâu, ngày nào, mấy người. Dùng ở trang chủ (big), trang tìm kiếm (bar) và thanh đầu trang (mini).
 * Các mục nối liền nhau; bấm một mục thì bảng chọn mở ngay dưới nó, trên điện thoại thì trượt lên từ đáy.
 */
export function TripFields({ trip, set, catalogue, look, flow, onSubmit, children }: {
  trip: Trip; set: (t: Trip) => void; catalogue: Catalogue | null; look: 'big' | 'bar' | 'mini';
  /** Chọn xong một mục thì mở tiếp mục còn trống */
  flow?: boolean;
  /** Có thì thanh là một form tìm kiếm */
  onSubmit?: () => void;
  /** Nút ở cuối thanh */
  children: ReactNode;
}) {
  const id = useId();
  const phone = usePhone();
  const [open, setOpen] = useState<Key | ''>('');
  const root = useRef<HTMLFormElement & HTMLDivElement>(null);
  const cells = { place: useRef<HTMLButtonElement>(null), stay: useRef<HTMLButtonElement>(null), people: useRef<HTMLButtonElement>(null) };
  const value = { place: trip.city, stay: stayText(trip), people: guestText(trip) };
  // Chữ ngắn dùng khi ô hẹp
  const brief = { place: trip.city, stay: stayText(trip, true), people: guestText(trip, true) };
  const fits = { big: ['sm:max-lg:hidden', 'hidden sm:max-lg:inline'], bar: ['max-lg:hidden', 'lg:hidden'], mini: ['hidden', ''] }[look];

  const close = () => { if (open) cells[open].current?.focus(); setOpen(''); };
  function pick(t: Trip) {
    set(t);
    const next = !flow ? '' : !t.checkOut ? 'stay' : !t.guests ? 'people' : '';
    if (next && next !== open) setOpen(next); else close();
  }
  const panel = (key: Key) => key === 'place' ? <Places catalogue={catalogue} value={trip.city} typing={!phone} onPick={(city) => pick({ ...trip, city })} />
    : key === 'stay' ? <Stay trip={trip} onChange={(checkIn, checkOut) => { const t = { ...trip, checkIn, checkOut }; if (checkOut) pick(t); else set(t); }} onDone={close} />
    : <People trip={trip} onChange={set} onDone={close} />;

  const shell = {
    ref: root, className: `trip trip-${look}`, 'data-open': open && !phone ? '' : undefined,
    onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Escape' && open && !phone) { e.preventDefault(); e.stopPropagation(); close(); } },
    // Đi bằng phím Tab ra khỏi thanh thì khung đang mở tự đóng
    onBlur: (e: FocusEvent) => { if (!phone && e.relatedTarget && !root.current?.contains(e.relatedTarget)) setOpen(''); },
  };
  const inside = (
    <>
      {STEPS.map((s) => (
        <Fragment key={s.key}>
          <button ref={cells[s.key]} type="button" className="trip-cell" aria-haspopup="dialog" aria-expanded={open === s.key} aria-label={`${s.label}: ${value[s.key] || s.empty}`} data-filled={value[s.key] ? '' : undefined}
            onClick={() => setOpen(open === s.key ? '' : s.key)} onFocus={(e) => { if (open && open !== s.key && !phone && e.currentTarget.matches(':focus-visible')) setOpen(''); }}>
            {open === s.key && !phone && <motion.span layoutId={`${id}on`} className="trip-on" transition={{ type: 'spring', duration: 0.4, bounce: 0.12 }} />}
            <span className="trip-icon">{s.icon}</span>
            <span className="trip-text"><span className="trip-label">{s.label}</span><span className="trip-value">{value[s.key] ? <><span className={fits[0]}>{value[s.key]}</span><span className={fits[1]}>{brief[s.key]}</span></> : look === 'mini' ? s.label : s.empty}</span></span>
            <svg viewBox="0 0 20 20" aria-hidden="true" className="trip-more" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M7.5 4.5 13 10l-5.5 5.5" /></svg>
          </button>
          {open === s.key && !phone && <Popup anchor={cells[s.key]} within={root} align={s.align} room={look === 'big'} label={s.ask} onClose={() => setOpen('')} className="rounded-[28px]!">{panel(s.key)}</Popup>}
        </Fragment>
      ))}
      {children}
      {phone && <Drawer open={!!open} title={STEPS.find((s) => s.key === open)?.ask ?? ''} onClose={() => setOpen('')}>{open && panel(open)}</Drawer>}
    </>
  );
  if (!onSubmit) return <div {...shell} role="group" aria-label="Chuyến đi">{inside}</div>;
  return (
    <form {...shell} role="search" aria-label="Tìm nhà" onSubmit={(e) => {
      e.preventDefault();
      // Mới chọn ngày nhận phòng thì mở lại lịch để chọn nốt ngày trả
      if (trip.checkIn && !trip.checkOut) return setOpen('stay');
      setOpen('');
      onSubmit();
    }}>{inside}</form>
  );
}

const bare = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase().trim();

function Places({ catalogue, value, typing, onPick }: { catalogue: Catalogue | null; value: string; /** Đặt sẵn con trỏ vào ô gõ. Điện thoại thì không, kẻo bàn phím bật lên che mất danh sách */ typing: boolean; onPick: (city: string) => void }) {
  const cities = citiesOf(catalogue);
  const many = cities.length > 8;
  const box = useRef<HTMLDivElement>(null);
  const [word, setWord] = useState('');
  const shown = cities.filter((c) => bare(c.label).includes(bare(word)));
  const total = cities.reduce((n, c) => n + (c.count ?? 0), 0);
  useEffect(() => { box.current?.querySelector<HTMLElement>(many && typing ? 'input' : '[aria-pressed="true"]')?.focus({ preventScroll: true }); }, [many, typing]);
  function key(e: KeyboardEvent) {
    const list = [...box.current!.querySelectorAll<HTMLElement>('button')];
    const at = list.indexOf(document.activeElement as HTMLElement);
    const to = { ArrowDown: at + 1, ArrowRight: at + 1, ArrowUp: at - 1, ArrowLeft: at - 1 }[e.key];
    if (to === undefined || (at < 0 && !/Down|Up/.test(e.key))) return;
    e.preventDefault();
    list[Math.max(0, Math.min(list.length - 1, to))]?.focus();
  }
  const row = (c: City | null) => (
    <button key={c?.value ?? ''} type="button" aria-pressed={value === (c?.value ?? '')} onClick={() => onPick(c?.value ?? '')} className="group flex min-h-18 w-full items-center gap-3.5 rounded-[20px] p-2 pr-4 text-left hover:bg-foam aria-pressed:bg-foam">
      <span className="relative grid size-14 shrink-0 place-items-center overflow-hidden rounded-2xl bg-foam text-sea group-hover:bg-card group-aria-pressed:bg-card">{c ? c.cover ? <Photo src={c.cover} sizes="56px" /> : <span className="w-6">{STEPS[0]!.icon}</span> : <svg viewBox="0 0 24 24" className="w-7" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="m15.6 8.4-2 5.2-5.2 2 2-5.2 5.2-2Z" /></svg>}</span>
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-2"><b className="truncate font-semibold">{c?.label ?? 'Đi đâu cũng được'}</b><svg viewBox="0 0 16 12" aria-hidden="true" className="w-3.5 shrink-0 text-sea not-group-aria-pressed:hidden" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m2 6 4 4 8-8" /></svg>{(c ? c.count : total) ? <span className="ml-auto shrink-0 text-sm font-medium text-mute">{c ? c.count : total} căn</span> : null}</span>
        <span className="block truncate text-sm text-mute">{c ? c.text : 'Xem nhà ở mọi nơi'}</span>
      </span>
    </button>
  );
  return (
    <div ref={box} onKeyDown={key} className="grid gap-1 p-3 max-sm:pt-0 sm:w-[40rem] sm:grid-cols-2">
      {many && <input value={word} onChange={(e) => setWord(e.target.value)} aria-label="Tìm nơi đến" placeholder="Gõ tên nơi bạn muốn đến" className="col-span-full mb-1 min-h-12 rounded-2xl bg-foam px-4" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (shown[0]) onPick(shown[0].value); } }} />}
      {!word && <div className="col-span-full">{row(null)}</div>}
      {shown.map(row)}
      {!shown.length && <p className="col-span-full px-3 py-4 text-mute">Chưa có căn nào ở nơi này. Bạn thử tên khác hoặc xem mọi nơi nhé.</p>}
    </div>
  );
}

const Foot = ({ clear, disabled, onClear, onDone }: { clear: string; disabled: boolean; onClear: () => void; onDone: () => void }) => (
  <div className="sticky bottom-0 -mx-4 -mb-4 flex items-center justify-between gap-3 bg-card px-4 pt-1 pb-4"><button type="button" disabled={disabled} onClick={onClear} className="min-h-11 rounded-full px-3 font-medium text-sea hover:bg-foam disabled:opacity-40">{clear}</button><button type="button" className="btn min-w-28" onClick={onDone}>Xong</button></div>
);

function Stay({ trip, onChange, onDone }: { trip: Trip; onChange: (checkIn: string, checkOut: string) => void; onDone: () => void }) {
  const wide = useWide();
  return (
    <div className="p-4 max-sm:pt-0 max-md:sm:w-88 md:w-[42rem] md:px-6">
      <div className="-mx-4 mb-3 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">{quickStays().map((q) => <button key={q.text} type="button" aria-pressed={trip.checkIn === q.from && trip.checkOut === q.to} onClick={() => onChange(q.from, q.to)} className="min-h-11 shrink-0 rounded-full bg-foam px-4 font-medium hover:bg-pale aria-pressed:bg-act aria-pressed:text-on-act">{q.text}</button>)}</div>
      <Calendar key={trip.checkOut} autoFocus months={wide ? 2 : 1} checkIn={trip.checkIn} checkOut={trip.checkOut} onChange={onChange} />
      <Foot clear="Xóa ngày" disabled={!trip.checkIn} onClear={() => onChange('', '')} onDone={onDone} />
    </div>
  );
}

const PEOPLE = [
  { key: 'adults', label: 'Người lớn', hint: 'Từ 13 tuổi' },
  { key: 'children', label: 'Trẻ em', hint: 'Ưu tiên căn có chỗ chơi' },
  { key: 'elderly', label: 'Người lớn tuổi', hint: 'Ưu tiên phòng tầng trệt' },
] as const;

function People({ trip, onChange, onDone }: { trip: Trip; onChange: (t: Trip) => void; onDone: () => void }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector<HTMLElement>('[data-more]')?.focus({ preventScroll: true }); }, []);
  const now = { adults: trip.guests - trip.children - trip.elderly, children: trip.children, elderly: trip.elderly };
  function step(key: keyof typeof now, n: number) {
    const t = { ...now, [key]: now[key] + n };
    // Trẻ em luôn đi cùng ít nhất một người lớn
    if (t.children && !t.adults && !t.elderly) t.adults = 1;
    const guests = t.adults + t.children + t.elderly;
    if (guests <= MAX_GUESTS) onChange({ ...trip, guests, children: t.children, elderly: t.elderly });
  }
  const round = 'grid size-11 place-items-center rounded-full bg-foam text-sea hover:bg-pale disabled:opacity-35 disabled:hover:bg-foam';
  return (
    <div ref={box} className="p-4 max-sm:pt-0 sm:w-96">
      <ul className="mb-2 px-1">
        {PEOPLE.map((p) => {
          const n = now[p.key];
          const last = p.key !== 'children' && n === 1 && !!now.children && now.adults + now.elderly === 1;
          return (
            <li key={p.key} className="flex items-center justify-between gap-4 border-t border-line py-3 first:border-0">
              <span><b className="block font-semibold">{p.label}</b><span className="block text-sm text-mute">{p.hint}</span></span>
              <span className="flex shrink-0 items-center" role="group" aria-label={p.label}>
                <button type="button" className={round} disabled={!n || last} aria-label={`Bớt ${p.label.toLowerCase()}`} onClick={() => step(p.key, -1)}><svg viewBox="0 0 20 20" aria-hidden="true" className="size-5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4.5 10h11" /></svg></button>
                <output className="w-11 text-center text-lg font-semibold">{n}</output>
                <button type="button" data-more={p.key === 'adults' ? '' : undefined} className={round} disabled={trip.guests >= MAX_GUESTS} aria-label={`Thêm ${p.label.toLowerCase()}`} onClick={() => step(p.key, 1)}><svg viewBox="0 0 20 20" aria-hidden="true" className="size-5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M4.5 10h11M10 4.5v11" /></svg></button>
              </span>
            </li>
          );
        })}
      </ul>
      <Foot clear="Xóa số khách" disabled={!trip.guests} onClear={() => onChange({ ...trip, guests: EMPTY.guests, children: EMPTY.children, elderly: EMPTY.elderly })} onDone={onDone} />
    </div>
  );
}
