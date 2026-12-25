'use client';
import { type InputHTMLAttributes, type KeyboardEvent, useId, useRef, useState } from 'react';
import { plain } from '@/lib/text';
import { Popup } from './popup';

/** Ô nhập chữ có gợi ý bên dưới. Gõ không dấu vẫn tìm được, và vẫn nhận tên chưa có trong danh sách. */
export function Suggest({ value, options, onChange, ...rest }: { value: string; options: string[]; onChange: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const list = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  const found = options.filter((o) => plain(o).includes(plain(value)) && o !== value).slice(0, 7);
  const show = open && found.length > 0;
  const choose = (o: string) => { onChange(o); setOpen(false); setAt(-1); };
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape' && show) { e.preventDefault(); setOpen(false); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); setAt((i) => (i + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % Math.max(1, found.length)); }
    else if (e.key === 'Enter' && show && found[at]) { e.preventDefault(); choose(found[at]); }
  }
  return (
    <>
      <input {...rest} ref={input} role="combobox" aria-expanded={show} aria-controls={list} aria-autocomplete="list" aria-activedescendant={show && at >= 0 ? `${list}-${at}` : undefined} autoComplete="off" className="field" value={value}
        onChange={(e) => { onChange(e.target.value); setOpen(true); setAt(-1); }} onFocus={() => setOpen(true)} onKeyDown={key} onBlur={(e) => { setOpen(false); rest.onBlur?.(e); }} />
      {show && <Popup anchor={input} fit onClose={() => setOpen(false)}>
        <ul id={list} role="listbox" aria-label="Gợi ý" onMouseDown={(e) => e.preventDefault()} className="p-1.5">
          {found.map((o, i) => <li key={o} id={`${list}-${i}`} role="option" aria-selected={i === at} onClick={() => choose(o)} onPointerMove={() => setAt(i)} className={`flex min-h-11 cursor-pointer items-center rounded-xl px-3 ${i === at ? 'bg-pale' : ''}`}>{o}</li>)}
        </ul>
      </Popup>}
    </>
  );
}
