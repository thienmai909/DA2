'use client';
import { useState } from 'react';
import { addDays, todayIso } from '@/lib/format';
import type { Range } from '@/lib/types';

const pad = (n: number) => String(n).padStart(2, '0');

/** Lịch trống theo tháng. Bấm ngày nhận rồi ngày trả phòng. */
export function Calendar({ busy, checkIn, checkOut, onChange }: { busy: Range[]; checkIn: string; checkOut: string; onChange: (checkIn: string, checkOut: string) => void }) {
  const today = todayIso();
  const [month, setMonth] = useState((checkIn || today).slice(0, 7));
  const [y, m] = month.split('-').map(Number) as [number, number];
  const first = new Date(Date.UTC(y, m - 1, 1));
  const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  const move = (n: number) => { const d = new Date(Date.UTC(y, m - 1 + n, 1)); setMonth(`${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`); };

  const nightBusy = (d: string) => busy.some((r) => r.startDate <= d && d < r.endDate);
  const choosingEnd = !!checkIn && !checkOut;
  // Khi chọn ngày trả, chỉ cho tới đêm kín đầu tiên sau ngày nhận
  const limit = choosingEnd ? busy.filter((r) => r.startDate >= checkIn).map((r) => r.startDate).sort()[0] : undefined;
  const canEnd = (d: string) => choosingEnd && d > checkIn && (!limit || d <= limit);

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
      <div className="grid grid-cols-7 gap-1 text-center text-sm tabular-nums">
        {['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => <span key={d} className="py-1 text-xs text-mute">{d}</span>)}
        {Array.from({ length: offset }, (_, i) => <span key={`x${i}`} />)}
        {Array.from({ length: count }, (_, i) => {
          const d = `${month}-${pad(i + 1)}`;
          const full = nightBusy(d);
          const picked = d === checkIn || d === checkOut;
          const between = !!checkOut && d > checkIn && d < checkOut;
          return (
            <button key={d} type="button" disabled={d < today || (full && !canEnd(d))} aria-pressed={picked || between} aria-label={`${i + 1}/${m}/${y}${full ? ', đã kín' : ''}`} onClick={() => pick(d)}
              className={`h-10 rounded ${picked ? 'bg-pine font-semibold text-white' : between ? 'bg-pine-soft' : full ? 'text-mute line-through' : 'hover:bg-pine-soft'} disabled:opacity-45`}>{i + 1}</button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-mute">{choosingEnd ? `Chọn ngày trả phòng, sớm nhất ${addDays(checkIn, 1).split('-').reverse().join('/')}.` : 'Ngày gạch ngang đã kín.'}</p>
    </div>
  );
}
