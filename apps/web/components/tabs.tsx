'use client';
import { type KeyboardEvent, useRef } from 'react';

/** Hàng tab dùng chung: vuốt ngang trên điện thoại, phím mũi tên trên bàn phím. Tab vừa chọn luôn được kéo vào trong tầm nhìn. */
export function Tabs({ label, items, at, onPick, panel }: { label: string; items: string[]; at: number; onPick: (i: number) => void; /** id của phần nội dung mà hàng tab điều khiển */ panel: string }) {
  const row = useRef<HTMLDivElement>(null);
  function pick(i: number, focus?: boolean) {
    onPick(i);
    const el = row.current!.children[i] as HTMLElement;
    row.current!.scrollTo({ left: el.offsetLeft - row.current!.offsetLeft - (row.current!.clientWidth - el.clientWidth) / 2, behavior: 'smooth' });
    if (focus) el.focus({ preventScroll: true });
  }
  function key(e: KeyboardEvent) {
    const to = { ArrowRight: (at + 1) % items.length, ArrowLeft: (at + items.length - 1) % items.length, Home: 0, End: items.length - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(to, true);
  }
  return <div ref={row} role="tablist" aria-label={label} onKeyDown={key} className="tabs max-sm:-mx-4 max-sm:px-4">{items.map((text, i) => <button key={text} type="button" role="tab" aria-selected={i === at} aria-controls={panel} tabIndex={i === at ? 0 : -1} className="tab" onClick={() => pick(i)}>{text}</button>)}</div>;
}
