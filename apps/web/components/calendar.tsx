'use client';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { addDays, todayIso } from '@/lib/format';
import type { Range } from '@/lib/types';

const pad = (n: number) => String(n).padStart(2, '0');

/** Lịch trống theo tháng. Bấm ngày nhận rồi ngày trả phòng. */
export function Calendar({ busy, checkIn, checkOut, onChange, editEnd, autoFocus, startLabel = 'ngày nhận phòng', endLabel = 'ngày trả phòng' }: { busy: Range[]; checkIn: string; checkOut: string; onChange: (checkIn: string, checkOut: string) => void; /** Giữ ngày nhận, chỉ chọn lại ngày trả */ editEnd?: boolean; autoFocus?: boolean; startLabel?: string; endLabel?: string }) {
  const grid = useRef<HTMLDivElement>(null);
  const aim = useRef(autoFocus ? (editEnd && checkOut) || checkIn || todayIso() : '');
  const today = todayIso();
  const [month, setMonth] = useState(((editEnd && checkOut) || checkIn || today).slice(0, 7));
  const [y, m] = month.split('-').map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  const move = (n: number) => { const d = new Date(Date.UTC(y, m - 1 + n, 1)); setMonth(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`); };

  const nightBusy = (d: string) => busy.some((r) => r.startDate <= d && d < r.endDate);
  const choosingEnd = !!checkIn && (!checkOut || !!editEnd);
  // Khi chọn ngày trả, chỉ cho tới đêm kín đầu tiên sau ngày nhận
  const limit = choosingEnd ? busy.filter((r) => r.startDate >= checkIn).map((r) => r.startDate).sort()[0] : undefined;
  const canEnd = (d: string) => choosingEnd && d > checkIn && (!limit || d <= limit);

  // Phím mũi tên đi từng ngày, từng tuần; sang tháng khác thì lật trang rồi mới đặt tiêu điểm
  useEffect(() => {
    if (!aim.current) return;
    grid.current?.querySelector<HTMLButtonElement>(`[data-day="${aim.current}"]`)?.focus();
    aim.current = '';
  }, [month]);
  function key(e: KeyboardEvent) {
    const from = (e.target as HTMLElement).dataset.day;
    const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!from || !n) return;
    e.preventDefault();
    // Ngày kín thì nhảy tiếp, nhưng không đi quá hai tháng
    for (let d = addDays(from, n), i = 0; d >= today && i < 60; d = addDays(d, n), i++) {
      if (nightBusy(d) && !canEnd(d)) continue;
      if (d.slice(0, 7) === month) grid.current?.querySelector<HTMLButtonElement>(`[data-day="${d}"]`)?.focus();
      else { aim.current = d; setMonth(d.slice(0, 7)); }
      return;
    }
  }

  function pick(d: string) {
    if (canEnd(d)) onChange(checkIn, d);
    else onChange(d, '');
  }
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button type="button" className="btn-quiet" disabled={month <= today.slice(0, 7)} onClick={() => move(-1)} aria-label="Tháng trước">←</button>
        <span className="font-medium" aria-live="polite">Tháng {m}/{y}</span>
        <button type="button" className="btn-quiet" onClick={() => move(1)} aria-label="Tháng sau">→</button>
      </div>
      <div ref={grid} onKeyDown={key} className="grid grid-cols-7 gap-y-1 text-center text-sm tabular-nums">
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => <span key={d} className="py-1 text-xs text-mute">{d}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={`x${i}`} />)}
        {Array.from({ length: count }, (_, i) => {
          const d = `${month}-${pad(i + 1)}`;
          const full = nightBusy(d);
          const picked = d === checkIn || d === checkOut;
          const between = !!checkOut && d > checkIn && d < checkOut;
          return (
            <button key={d} data-day={d} type="button" disabled={d < today || (full && !canEnd(d))} aria-pressed={picked || between} aria-label={`${i + 1}/${m}/${y}${full ? ', đã kín' : ''}`} aria-current={d === today ? 'date' : undefined} onClick={() => pick(d)}
              className={`h-11 ${picked ? `bg-act font-semibold text-on-act ${!checkOut ? 'rounded-xl' : d === checkIn ? 'rounded-l-xl' : 'rounded-r-xl'}` : between ? 'bg-pale' : full ? 'text-mute line-through' : `rounded-xl hover:bg-pale ${d === today ? 'font-bold text-sea shadow-[inset_0_0_0_1.5px_var(--color-cadet)]' : ''}`} disabled:opacity-45`}>{i + 1}</button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-mute">{choosingEnd ? `Chọn ${endLabel}, sớm nhất ${addDays(checkIn, 1).split('-').reverse().join('/')}.` : `${checkIn ? '' : `Chọn ${startLabel}. `}${busy.length ? 'Ngày gạch ngang đã kín.' : ''}`}</p>
    </div>
  );
}
