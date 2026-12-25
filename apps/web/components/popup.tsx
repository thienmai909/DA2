'use client';
import { type ReactNode, type RefObject, useLayoutEffect, useRef } from 'react';

/** Khung mở ra cạnh một ô nhập. Nằm ở lớp trên cùng của trình duyệt (popover) nên không bị hộp thoại hay khung cắt góc che mất.
    sheet: trên điện thoại thì bám đáy màn hình cho dễ bấm. */
export function Popup({ anchor, onClose, sheet, className = '', children }: { anchor: RefObject<HTMLElement | null>; onClose: () => void; sheet?: boolean; className?: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useLayoutEffect(() => {
    const el = box.current!, from = anchor.current!;
    el.showPopover();
    const place = () => {
      if (sheet && innerWidth < 640) return Object.assign(el.style, { left: '8px', right: '8px', width: 'auto', justifySelf: 'stretch', top: 'auto', bottom: '8px' });
      const a = from.getBoundingClientRect();
      if (!sheet) el.style.minWidth = `${a.width}px`;
      const w = el.offsetWidth, h = el.offsetHeight;
      const below = a.bottom + 8 + h <= innerHeight - 8 || a.top - 8 - h < 8;
      return Object.assign(el.style, { right: 'auto', bottom: 'auto', left: `${Math.max(8, Math.min(a.left, innerWidth - w - 8))}px`, top: `${Math.max(8, below ? Math.min(a.bottom + 8, innerHeight - h - 8) : a.top - 8 - h)}px` });
    };
    place();
    const outside = (e: Event) => { const t = e.target as Node; if (!el.contains(t) && !from.contains(t)) close.current(); };
    // Phím Esc chỉ đóng khung này, không đóng luôn hộp thoại đang chứa nó
    const dialog = from.closest('dialog');
    const stay = (e: Event) => { e.preventDefault(); close.current(); };
    dialog?.addEventListener('cancel', stay);
    const size = new ResizeObserver(place);
    size.observe(el);
    document.addEventListener('pointerdown', outside);
    addEventListener('scroll', place, { capture: true, passive: true });
    addEventListener('resize', place);
    return () => { setTimeout(() => dialog?.removeEventListener('cancel', stay)); size.disconnect(); document.removeEventListener('pointerdown', outside); removeEventListener('scroll', place, { capture: true }); removeEventListener('resize', place); };
  }, [anchor, sheet]);
  return <div ref={box} popover="manual" className={`popup ${className}`}>{children}</div>;
}
