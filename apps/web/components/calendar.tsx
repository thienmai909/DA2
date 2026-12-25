'use client';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { addDays, date, todayIso } from '@/lib/format';
import type { Range } from '@/lib/types';

const pad = (n: number) => String(n).padStart(2, '0');
const shift = (month: string, n: number) => { const [y, m] = month.split('-').map(Number) as [number, number]; return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 7); };
const Arrow = ({ back }: { back?: boolean }) => <svg viewBox="0 0 20 20" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={back ? 'M12.5 4.5 7 10l5.5 5.5' : 'M7.5 4.5 13 10l-5.5 5.5'} /></svg>;

/** Lịch chọn khoảng ngày ở. Bấm ngày nhận rồi ngày trả phòng; rê chuột thì thấy trước khoảng sẽ chọn. */
export function Calendar({ busy = [], checkIn, checkOut, onChange, editEnd, autoFocus, months = 1, startLabel = 'ngày nhận phòng', endLabel = 'ngày trả phòng' }: { busy?: Range[]; checkIn: string; checkOut: string; onChange: (checkIn: string, checkOut: string) => void; /** Giữ ngày nhận, chỉ chọn lại ngày trả */ editEnd?: boolean; autoFocus?: boolean; /** Số tháng hiện cạnh nhau */ months?: 1 | 2; startLabel?: string; endLabel?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const today = todayIso();
  const aim = useRef(autoFocus ? (editEnd && checkOut) || checkIn || today : '');
  const [first, setFirst] = useState(((editEnd && checkOut) || checkIn || today).slice(0, 7));
  const [over, setOver] = useState('');
  const shown = Array.from({ length: months }, (_, i) => shift(first, i));

  const nightBusy = (d: string) => busy.some((r) => r.startDate <= d && d < r.endDate);
  const choosingEnd = !!checkIn && (!checkOut || !!editEnd);
  // Khi chọn ngày trả, chỉ cho tới đêm kín đầu tiên sau ngày nhận
  const limit = choosingEnd ? busy.filter((r) => r.startDate >= checkIn).map((r) => r.startDate).sort()[0] : undefined;
  const canEnd = (d: string) => choosingEnd && d > checkIn && (!limit || d <= limit);
  const guess = !checkOut && canEnd(over) ? over : '';

  // Phím mũi tên đi từng ngày, từng tuần; sang tháng khác thì lật trang rồi mới đặt tiêu điểm
  const focus = (d: string) => box.current?.querySelector<HTMLButtonElement>(`[data-day="${d}"]`)?.focus();
  useEffect(() => { if (aim.current) focus(aim.current); aim.current = ''; }, [first]);
  function key(e: KeyboardEvent) {
    const from = (e.target as HTMLElement).dataset.day;
    const n = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key];
    if (!from || !n) return;
    e.preventDefault();
    // Ngày kín thì nhảy tiếp, nhưng không đi quá hai tháng
    for (let d = addDays(from, n), i = 0; d >= today && i < 60; d = addDays(d, n), i++) {
      if (nightBusy(d) && !canEnd(d)) continue;
      const month = d.slice(0, 7);
      if (shown.includes(month)) focus(d);
      else { aim.current = d; setFirst(month < first ? month : shift(month, 1 - months)); }
      return;
    }
  }

  const pick = (d: string) => { setOver(''); if (canEnd(d)) onChange(checkIn, d); else onChange(d, ''); };
  return (
    <div>
      <div ref={box} onKeyDown={key} onPointerLeave={() => setOver('')} className={months > 1 ? 'grid grid-cols-2 gap-8' : ''}>
        {shown.map((month, at) => {
          const [y, m] = month.split('-').map(Number) as [number, number];
          const count = new Date(Date.UTC(y, m, 0)).getUTCDate();
          const offset = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 6) % 7;
          return (
            <div key={month} role="group" aria-label={`Tháng ${m} năm ${y}`}>
              <div className="mb-1 grid grid-cols-[2.75rem_1fr_2.75rem] items-center">
                {at === 0 ? <button type="button" className="month-turn" disabled={first <= today.slice(0, 7)} onClick={() => setFirst(shift(first, -1))} aria-label="Tháng trước"><Arrow back /></button> : <span />}
                <span className="text-center font-semibold" aria-live="polite">Tháng {m}, {y}</span>
                {at === months - 1 && <button type="button" className="month-turn" onClick={() => setFirst(shift(first, 1))} aria-label="Tháng sau"><Arrow /></button>}
              </div>
              <div aria-hidden="true" className="grid grid-cols-7 text-center text-xs font-medium text-mute">{['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'].map((d) => <span key={d} className="py-1.5">{d}</span>)}</div>
              <div className="days">
                {Array.from({ length: offset }, (_, i) => <span key={`x${i}`} />)}
                {Array.from({ length: count }, (_, i) => {
                  const d = `${month}-${pad(i + 1)}`;
                  const full = nightBusy(d);
                  const end = checkOut || guess;
                  return (
                    <button key={d} data-day={d} type="button" disabled={d < today || (full && !canEnd(d))} aria-pressed={d === checkIn || d === checkOut || (!!checkOut && d > checkIn && d < checkOut)} aria-label={`${i + 1}/${m}/${y}${full ? ', đã kín' : ''}`} aria-current={d === today ? 'date' : undefined}
                      onClick={() => pick(d)} onPointerEnter={(e) => { if (e.pointerType === 'mouse') setOver(d); }} onFocus={() => setOver(d)}
                      className={`day ${full ? 'line-through' : ''}`} data-start={d === checkIn ? '' : undefined} data-end={d === end && d !== checkIn ? '' : undefined} data-in={end && d > checkIn && d < end ? '' : undefined} data-paired={end ? '' : undefined} data-guess={guess ? '' : undefined}>{i + 1}</button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-2 min-h-5 text-sm text-mute" aria-live="polite">{choosingEnd ? `Chọn ${endLabel}, sớm nhất ${date(addDays(checkIn, 1))}.` : `${checkIn ? '' : `Chọn ${startLabel}. `}${busy.length ? 'Ngày gạch ngang đã kín.' : ''}`}</p>
    </div>
  );
}
