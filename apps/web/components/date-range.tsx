'use client';
import { useEffect, useId, useRef, useState } from 'react';
import { date } from '@/lib/format';
import type { Range } from '@/lib/types';
import { Calendar } from './calendar';
import { Popup } from './popup';

/** Hai ô ngày dùng chung một lịch tiếng Việt, thay cho <input type="date">. Đặt trong lưới: mỗi ô chiếm một cột.
    Form chỉ gửi được khi đã chọn đủ cả hai ngày (hoặc bỏ trống cả hai nếu không bắt buộc). */
export function DateRange({ names, hideLabels, onChange, labels = ['Nhận phòng', 'Trả phòng'], say, from = '', to = '', busy = [], required }: { names: [string, string]; /** Dùng nhãn làm chữ gợi ý trong ô */ hideLabels?: boolean; onChange?: (from: string, to: string) => void; labels?: [string, string]; /** Cách gọi hai ngày trong câu hướng dẫn dưới lịch */ say?: [string, string]; from?: string; to?: string; busy?: Range[]; required?: boolean }) {
  const id = useId();
  const [stay, setStay] = useState<[string, string]>([from, to]);
  const [open, setOpen] = useState<'' | 'start' | 'end'>('');
  const start = useRef<HTMLButtonElement>(null);
  const end = useRef<HTMLButtonElement>(null);
  const [checkIn, checkOut] = stay;
  useEffect(() => setStay([from, to]), [from, to]);
  const missing = required ? !checkIn || !checkOut : !!checkIn && !checkOut;

  useEffect(() => {
    const form = start.current!.form;
    if (!form || !missing) return;
    // Chặn trước khi form gửi đi rồi mở lịch ở ngày còn thiếu
    const stop = (e: Event) => { e.preventDefault(); e.stopImmediatePropagation(); setOpen(checkIn ? 'end' : 'start'); };
    form.addEventListener('submit', stop, true);
    return () => form.removeEventListener('submit', stop, true);
  }, [missing, checkIn]);

  const close = (focus = true) => { if (focus) (open === 'end' ? end : start).current?.focus(); setOpen(''); };
  const cell = (i: 0 | 1) => {
    const mode = i ? 'end' : 'start';
    return (
      <div className="min-w-0">
        <label htmlFor={`${id}${i}`} className={hideLabels ? 'sr-only' : 'label'}>{labels[i]}</label>
        <button ref={i ? end : start} id={`${id}${i}`} type="button" aria-haspopup="dialog" aria-expanded={open === mode} aria-describedby={`${id}v${i}`} onClick={() => setOpen(open === mode ? '' : mode)} className={`field flex items-center justify-between gap-1.5 text-left active:transform-none! ${open === mode ? 'border-sea! bg-foam!' : ''}`}>
          <span id={`${id}v${i}`} className={`truncate ${stay[i] ? '' : 'text-mute'}`}>{stay[i] ? date(stay[i]) : hideLabels ? labels[i] : 'Chọn ngày'}</span>
          <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4.5 shrink-0 text-sea" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><rect x="2.5" y="4" width="15" height="13.5" rx="3.5" /><path d="M6.5 2v3.5M13.5 2v3.5M3 8.5h14" /></svg>
        </button>
        <input type="hidden" name={names[i]} value={stay[i]} />
      </div>
    );
  };
  return (
    <>
      {cell(0)}{cell(1)}
      {open && <Popup key={open} anchor={open === 'end' ? end : start} sheet onClose={() => close(false)} className="sm:w-88">
        <div role="dialog" aria-label={open === 'end' && checkIn ? labels[1] : labels[0]} className="p-4" onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); close(); } }}>
          <Calendar autoFocus busy={busy} checkIn={checkIn} checkOut={checkOut} editEnd={open === 'end'} startLabel={say?.[0]} endLabel={say?.[1]} onChange={(a, b) => { setStay([a, b]); if (b) { onChange?.(a, b); close(); } }} />
          <div className="mt-3 flex justify-between"><button type="button" className="min-h-11 rounded-full px-3 font-medium text-sea hover:bg-foam disabled:opacity-40" disabled={!checkIn} onClick={() => { setStay(['', '']); onChange?.('', ''); }}>Xóa ngày</button><button type="button" className="btn" onClick={() => close()}>Xong</button></div>
        </div>
      </Popup>}
    </>
  );
}
