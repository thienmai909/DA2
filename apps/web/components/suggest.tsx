'use client';
import { type InputHTMLAttributes, type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { plain } from '@/lib/text';
import { Popup } from './popup';

/** Ô nhập chữ có gợi ý bên dưới. Gõ không dấu vẫn tìm được, và vẫn nhận tên chưa có trong danh sách. */
export function Suggest({ value, options, onChange, ...rest }: { value: string; options: string[]; onChange: (v: string) => void } & Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange'>) {
  const list = useId();
  const input = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [at, setAt] = useState(-1);
  // Mới bấm vào ô thì hiện đủ danh sách, bắt đầu gõ mới lọc
  const [typing, setTyping] = useState(false);
  const bare = (s: string) => plain(s).replaceAll(' ', '');
  const found = typing ? options.filter((o) => bare(o).includes(bare(value)) && o !== value) : options;
  const show = open && found.length > 0;
  useEffect(() => { if (show && at >= 0) document.getElementById(`${list}-${at}`)?.scrollIntoView({ block: 'nearest' }); }, [show, at, list]);
  const choose = (o: string) => { onChange(o); setOpen(false); setTyping(false); setAt(-1); };
  function key(e: KeyboardEvent) {
    if (e.key === 'Escape' && show) { e.preventDefault(); setOpen(false); }
    else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setOpen(true); setAt((i) => (i < 0 && e.key === 'ArrowUp' ? found.length - 1 : i + (e.key === 'ArrowDown' ? 1 : -1) + found.length) % Math.max(1, found.length)); }
    else if (e.key === 'Enter' && show && found[at]) { e.preventDefault(); choose(found[at]); }
  }
  return (
    <>
      <input {...rest} ref={input} role="combobox" aria-expanded={show} aria-controls={list} aria-autocomplete="list" aria-activedescendant={show && at >= 0 ? `${list}-${at}` : undefined} autoComplete="off" className="field" value={value}
        onChange={(e) => { onChange(e.target.value); setTyping(true); setOpen(true); setAt(-1); }} onFocus={() => { setTyping(false); setAt(-1); setOpen(true); }} onClick={() => { if (!open) setTyping(false); setOpen(true); }} onKeyDown={key} onBlur={(e) => { setOpen(false); rest.onBlur?.(e); }} />
      {show && <Popup anchor={input} fit className="max-h-[21rem]" onClose={() => setOpen(false)}>
        <ul id={list} role="listbox" aria-label="Gợi ý" onMouseDown={(e) => e.preventDefault()} className="p-1.5">
          {found.map((o, i) => <li key={o} id={`${list}-${i}`} role="option" aria-selected={i === at} onClick={() => choose(o)} onPointerMove={() => setAt(i)} className={`flex min-h-11 scroll-mb-12 cursor-pointer items-center rounded-xl px-3 ${i === at ? 'bg-pale' : ''} ${o === value ? 'font-bold' : ''}`}>{o}</li>)}
        </ul>
        {found.length > 6 && <p onMouseDown={(e) => e.preventDefault()} className="sticky bottom-0 border-t border-line bg-card px-4 py-2 text-sm text-mute">Có {found.length} mục, cuộn xuống hoặc gõ để tìm</p>}
      </Popup>}
    </>
  );
}
