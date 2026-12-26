'use client';
import dynamic from 'next/dynamic';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import type { Media } from '@/lib/types';
import { Photo } from './photo';

const Panorama = dynamic(() => import('./panorama'), { ssr: false });
const LABEL = { IMAGE: 'Ảnh', PANORAMA: 'Ảnh 360 độ', VIDEO: 'Video' };
const tube = (url: string) => url.match(/^https:\/\/(?:www\.youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/)?.[1];

/** Ảnh của một căn. Máy tính: lưới một ảnh lớn và bốn ảnh nhỏ, bấm để xem lớn. Điện thoại: khung vuốt ngang. */
export function Gallery({ media, title }: { media: Media[]; title: string }) {
  const [at, setAt] = useState<number | null>(null);
  // Số ô lấp kín lưới: 5, 3, 2 hoặc 1
  const count = media.length >= 5 ? 5 : Math.min(media.length, 3);
  if (!media.length) return <div className="relative aspect-video overflow-hidden rounded-[22px] md:aspect-3/1"><Photo src={null} sizes="100vw" /></div>;
  return (
    <>
      <div className="md:hidden"><Viewer media={media} title={title} /></div>
      <div className="mosaic relative max-md:hidden" data-n={count}>
        {media.slice(0, count).map((m, i) => <button key={m.id ?? i} type="button" aria-label={`Xem lớn ảnh ${i + 1} trên ${media.length}`} onClick={() => setAt(i)}><Photo src={m.url} alt={m.caption || title} sizes={i ? '25vw' : '50vw'} /></button>)}
        {media.length > count && <button type="button" onClick={() => setAt(0)} className="absolute! right-4 bottom-4 min-h-11 rounded-xl bg-card px-4 text-base font-bold text-ink shadow-mid hover:bg-pale">Xem cả {media.length} ảnh</button>}
      </div>
      {at !== null && <Big media={media} title={title} start={at} close={() => setAt(null)} />}
    </>
  );
}
function Big({ media, title, start, close }: { media: Media[]; title: string; start: number; close: () => void }) {
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => { box.current?.showModal(); }, []);
  return (
    <dialog ref={box} className="sheet w-[min(1080px,calc(100vw-2rem))]! p-4" aria-label={`Ảnh của ${title}`} onClose={close} onClick={(e) => { if (e.target === e.currentTarget) box.current?.close(); }}>
      <div className="mb-3 flex items-center justify-between gap-4 pl-1"><b className="truncate text-xl">{title}</b><button type="button" className="btn-quiet shrink-0" onClick={() => box.current?.close()}>Đóng</button></div>
      <Viewer media={media} title={title} start={start} />
    </dialog>
  );
}

/** Khung lớn và dải ảnh nhỏ bên dưới, xem được cả ảnh 360 độ và video. Vuốt ngang, bấm mũi tên hoặc dùng phím trái phải. */
export function Viewer({ media, title, start = 0 }: { media: Media[]; title: string; start?: number }) {
  const [index, setIndex] = useState(start);
  const strip = useRef<HTMLDivElement>(null);
  const from = useRef<[number, number] | null>(null);
  const m = media[index];
  if (!m) return null;
  const many = media.length > 1;
  function show(i: number, focus?: boolean) {
    const n = (i + media.length) % media.length;
    setIndex(n);
    const el = strip.current?.children[n] as HTMLElement | undefined;
    if (!el) return;
    strip.current!.scrollTo({ left: el.offsetLeft - (strip.current!.clientWidth - el.clientWidth) / 2, behavior: 'smooth' });
    if (focus) el.focus({ preventScroll: true });
  }
  function key(e: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (step) { e.preventDefault(); show(index + step, true); }
  }
  const video = tube(m.url);
  return (
    <section aria-label={`Ảnh và video của ${title}`}>
      <div className="relative aspect-4/3 overflow-hidden rounded-[18px] bg-foam sm:aspect-video"
        onTouchStart={(e) => { from.current = m.kind === 'IMAGE' ? [e.touches[0]!.clientX, e.touches[0]!.clientY] : null; }}
        onTouchEnd={(e) => { if (!from.current) return; const dx = e.changedTouches[0]!.clientX - from.current[0]; const dy = e.changedTouches[0]!.clientY - from.current[1]; if (many && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.5) show(index + (dx < 0 ? 1 : -1)); }}>
        {m.kind === 'PANORAMA' ? <Panorama url={m.url} caption={m.caption} />
          : m.kind === 'VIDEO' ? (video ? <iframe className="size-full" src={`https://www.youtube-nocookie.com/embed/${video}`} title={m.caption || 'Video'} allowFullScreen /> : <video key={m.url} className="size-full bg-night" src={m.url} controls preload="metadata" />)
            : <div key={m.url} className="gallery-in absolute inset-0"><Photo src={m.url} alt={m.caption || title} sizes="(min-width: 1024px) 65vw, 100vw" first /></div>}
        {m.kind === 'IMAGE' && m.caption && <p className="pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-[rgb(2_22_28/0.8)] to-transparent px-5 pt-12 pb-4 text-white">{m.caption}</p>}
        {many && <><b className="pointer-events-none absolute top-3 left-3 rounded-full bg-night px-3 py-1 text-sm text-white">{index + 1}/{media.length}</b><Turn side="left" act={() => show(index - 1)} /><Turn side="right" act={() => show(index + 1)} /></>}
      </div>
      {many && <div ref={strip} onKeyDown={key} role="group" aria-label="Chọn ảnh" className="gallery-strip relative -mx-1.5 mt-1.5 flex gap-2.5 overflow-x-auto p-1.5">{media.map((x, i) => { const id = tube(x.url); return (
        <button key={x.id ?? i} type="button" aria-label={`${LABEL[x.kind]} ${i + 1} trên ${media.length}`} aria-pressed={i === index} tabIndex={i === index ? 0 : -1} onClick={() => show(i)} className="thumb">
          {x.kind === 'VIDEO' && !id ? <video src={x.url} preload="metadata" muted tabIndex={-1} className="absolute inset-0 size-full object-cover" /> : <Photo src={id ? `https://i.ytimg.com/vi/${id}/mqdefault.jpg` : x.url} sizes="112px" />}
          {x.kind !== 'IMAGE' && <span className="absolute inset-0 grid place-items-center bg-[rgb(2_22_28/0.45)] text-sm font-bold text-white">{x.kind === 'PANORAMA' ? '360°' : <svg viewBox="0 0 20 20" aria-hidden="true" className="size-6" fill="currentColor"><path d="M6 3.8v12.4a.8.8 0 0 0 1.2.7l10-6.2a.8.8 0 0 0 0-1.4l-10-6.2a.8.8 0 0 0-1.2.7Z" /></svg>}</span>}
        </button>); })}</div>}
    </section>
  );
}
const Turn = ({ side, act }: { side: 'left' | 'right'; act: () => void }) => <button type="button" onClick={act} aria-label={side === 'left' ? 'Ảnh trước' : 'Ảnh sau'} className={`absolute top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full bg-card text-ink shadow-mid hover:bg-pale active:-translate-y-1/2! ${side === 'left' ? 'left-3' : 'right-3'}`}><svg viewBox="0 0 20 20" aria-hidden="true" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={side === 'left' ? 'M12 5 7 10l5 5' : 'm8 5 5 5-5 5'} /></svg></button>;
