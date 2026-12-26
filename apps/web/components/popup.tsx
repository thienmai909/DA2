'use client';
import { type ReactNode, type RefObject, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';

const media = (query: string) => ({ watch: (f: () => void) => { const m = matchMedia(query); m.addEventListener('change', f); return () => m.removeEventListener('change', f); }, now: () => matchMedia(query).matches });
const phone = media('(width < 40rem)');
const wide = media('(width >= 48rem)');
/** Máy chủ luôn trả lời là không, vì khung chỉ mở ra sau khi khách bấm. */
export const usePhone = () => useSyncExternalStore(phone.watch, phone.now, () => false);
export const useWide = () => useSyncExternalStore(wide.watch, wide.now, () => false);

/** Chiều cao thanh đầu trang luôn dính ở trên, cộng khoảng hở */
const HEAD = 88;

/** Khung mở ra cạnh một ô. Nằm ở lớp trên cùng của trình duyệt (popover) nên không bị hộp thoại hay khung cắt góc che mất.
    Mở xuống dưới, thiếu chỗ thì mở lên trên, thiếu cả hai thì cuộn bên trong khung. */
export function Popup({ anchor, within = anchor, align = 'start', fit, room, label, onClose, className = '', children }: {
  anchor: RefObject<HTMLElement | null>;
  /** Vùng bấm vào không làm đóng khung, mặc định là chính ô mở khung */
  within?: RefObject<HTMLElement | null>;
  align?: 'start' | 'center' | 'end';
  /** Rộng ít nhất bằng ô mở khung */
  fit?: boolean;
  /** Luôn mở xuống dưới; thiếu chỗ thì trang cuộn lên vừa đủ */
  room?: boolean;
  /** Có tên thì khung được đọc như một hộp thoại */
  label?: string;
  onClose: () => void; className?: string; children: ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  useLayoutEffect(() => {
    const el = box.current!, from = anchor.current!, area = within.current!;
    el.showPopover();
    const place = () => {
      // Căn ngang theo ô, căn dọc theo mép của cả thanh chứa ô
      const a = from.getBoundingClientRect(), edge = area.offsetHeight ? area.getBoundingClientRect() : a;
      if (a.bottom < 0 || a.top > innerHeight) return close.current();
      const at = el.scrollTop;
      el.style.maxHeight = '';
      if (fit) el.style.minWidth = `${a.width}px`;
      const w = el.offsetWidth, h = el.offsetHeight;
      const under = innerHeight - (room ? Math.min(edge.bottom, HEAD + edge.height) : edge.bottom) - 18, over = edge.top - 18;
      const below = room || h <= under || under >= over;
      const height = Math.min(h, Math.max(below ? under : over, 180));
      const left = align === 'center' ? a.left + (a.width - w) / 2 : align === 'end' ? a.right - w : a.left;
      Object.assign(el.style, { maxHeight: h > height ? `${height}px` : '', left: `${Math.max(8, Math.min(left, innerWidth - w - 8))}px`, top: `${Math.max(8, below ? edge.bottom + 10 : edge.top - 10 - height)}px` });
      el.scrollTop = at;
    };
    const makeRoom = () => {
      const a = area.getBoundingClientRect(), lack = Math.min(a.bottom + el.offsetHeight + 18 - innerHeight, a.top - HEAD);
      if (room && lack > 1) scrollBy({ top: lack, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    };
    place();
    makeRoom();
    const outside = (e: Event) => { const t = e.target as Node; if (!el.contains(t) && !area.contains(t)) close.current(); };
    const scroll = (e: Event) => { if (!el.contains(e.target as Node)) place(); };
    // Phím Esc chỉ đóng khung này, không đóng luôn hộp thoại đang chứa nó
    const dialog = from.closest('dialog');
    const stay = (e: Event) => { e.preventDefault(); close.current(); };
    dialog?.addEventListener('cancel', stay);
    const size = new ResizeObserver(() => { place(); makeRoom(); });
    size.observe(el);
    document.addEventListener('pointerdown', outside);
    addEventListener('scroll', scroll, { capture: true, passive: true });
    addEventListener('resize', place);
    return () => { setTimeout(() => dialog?.removeEventListener('cancel', stay)); size.disconnect(); document.removeEventListener('pointerdown', outside); removeEventListener('scroll', scroll, { capture: true }); removeEventListener('resize', place); };
  }, [anchor, within, align, fit, room]);
  return <div ref={box} popover="manual" role={label && 'dialog'} aria-label={label} className={`popup ${className}`}>{children}</div>;
}

/** Khung trượt lên từ đáy màn hình trên điện thoại. Luôn có mặt trong trang để lúc đóng còn trượt xuống được. */
export function Drawer({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  const last = useRef({ title, children });
  if (open) last.current = { title, children };
  useEffect(() => { const el = box.current!; if (open !== el.open) { if (open) el.showModal(); else el.close(); } }, [open]);
  return (
    <dialog ref={box} className="drawer" aria-label={last.current.title} onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sticky top-0 z-10 flex items-center justify-between gap-4 bg-card py-3 pr-3 pl-5"><b className="font-display text-xl">{last.current.title}</b><button type="button" onClick={onClose} aria-label="Đóng" className="grid size-11 shrink-0 place-items-center rounded-full bg-foam text-sea"><svg viewBox="0 0 20 20" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="m5 5 10 10M15 5 5 15" /></svg></button></div>
      {last.current.children}
    </dialog>
  );
}
