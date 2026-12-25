'use client';
import { type KeyboardEvent, useId, useRef, useState } from 'react';
import { Popup } from './popup';

export interface Option { value: string; label: string }

/** Ô xổ xuống dùng chung thay cho <select>. Gửi kèm form qua name, dùng được bằng bàn phím và gõ chữ để nhảy tới mục. */
export function Select({ label, hideLabel, name, options, value, defaultValue = '', onChange, className = '', field = 'field', wrong }: {
  label: string; hideLabel?: boolean; name?: string; options: Option[]; value?: string; defaultValue?: string; onChange?: (value: string) => void; className?: string; field?: string; /** id của dòng báo lỗi, chỉ có khi đang chọn sai */ wrong?: string;
}) {
  const id = useId();
  const [own, setOwn] = useState(defaultValue);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(0);
  const button = useRef<HTMLButtonElement>(null);
  const typed = useRef({ text: '', time: 0 });
  const now = value ?? own;
  const index = Math.max(0, options.findIndex((o) => o.value === now));
  const shown = options[index];

  const reveal = (i: number) => requestAnimationFrame(() => document.getElementById(`${id}-${i}`)?.scrollIntoView({ block: 'nearest' }));
  const move = (i: number) => { const n = Math.max(0, Math.min(options.length - 1, i)); setAt(n); reveal(n); };
  function show() { setOpen(true); move(index); }
  function choose(i: number) {
    const o = options[i];
    setOpen(false);
    if (!o || o.value === now) return;
    setOwn(o.value);
    onChange?.(o.value);
  }
  function key(e: KeyboardEvent) {
    const { key: k } = e;
    if (k === 'Tab') { if (open) choose(at); return; }
    if (k === 'Escape') { if (open) { e.preventDefault(); e.stopPropagation(); setOpen(false); } return; }
    if (k.length === 1 && k !== ' ' && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const t = typed.current;
      t.text = (e.timeStamp - t.time < 700 ? t.text : '') + k.toLowerCase();
      t.time = e.timeStamp;
      const hit = options.findIndex((o) => o.label.toLowerCase().startsWith(t.text));
      if (!open) setOpen(true);
      return move(hit < 0 ? (open ? at : index) : hit);
    }
    const step = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: options.length - 1 }[k];
    if (step === undefined && k !== 'Enter' && k !== ' ') return;
    e.preventDefault();
    if (!open) show();
    else if (step === undefined) choose(at);
    else move(step);
  }
  return (
    <div className={className}>
      <label htmlFor={id} className={hideLabel ? 'sr-only' : 'label'}>{label}</label>
      <button ref={button} id={id} type="button" role="combobox" aria-invalid={wrong ? true : undefined} aria-describedby={wrong} aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? `${id}-list` : undefined} aria-activedescendant={open ? `${id}-${at}` : undefined}
        onClick={() => (open ? setOpen(false) : show())} onKeyDown={key} onBlur={() => setOpen(false)} className={`${field} flex items-center justify-between gap-2 text-left active:transform-none!`}>
        <span className="truncate">{shown?.label}</span>
        <svg viewBox="0 0 12 8" aria-hidden="true" className={`w-3 shrink-0 text-sea transition-transform duration-150 ${open ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m1.5 1.5 4.5 5 4.5-5" /></svg>
      </button>
      {name && <input type="hidden" name={name} value={now} />}
      {open && <Popup anchor={button} fit onClose={() => setOpen(false)}>
        {/* Giữ tiêu điểm ở nút khi bấm vào danh sách */}
        <ul id={`${id}-list`} role="listbox" aria-label={label} onMouseDown={(e) => e.preventDefault()} className="max-h-72 overflow-y-auto overscroll-contain p-1.5 [scrollbar-width:thin] [scrollbar-color:var(--color-cadet)_transparent]">
          {options.map((o, i) => (
            <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={i === index} onClick={() => choose(i)} onPointerMove={() => setAt(i)}
              className={`flex min-h-11 cursor-pointer items-center justify-between gap-4 rounded-xl px-3 ${i === index ? 'bg-act font-semibold text-on-act' : i === at ? 'bg-pale' : ''} ${i === index && i === at ? 'bg-act-dark!' : ''}`}>
              {o.label}{i === index && <svg viewBox="0 0 16 12" aria-hidden="true" className="w-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="m2 6 4 4 8-8" /></svg>}
            </li>
          ))}
        </ul>
      </Popup>}
    </div>
  );
}
