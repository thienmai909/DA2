'use client';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import Link from 'next/link';
import { Suspense } from 'react';
import { detailHref, FilterDialog, NavLinks, Notice, Photo, useFilters } from '@/components/mau/shared';
import { money } from '@/lib/format';

const QUICK = ['pool', 'bbq', 'karaoke', 'kids_area', 'sea_view'];
const chip = 'inline-flex min-h-11 shrink-0 items-center rounded-full px-4 font-medium bg-[#f1edfb] hover:bg-[#e2daf6] aria-pressed:bg-(--fg) aria-pressed:text-white';

function Ring({ score }: { score: number }) {
  return (
    <span className="relative grid size-16 place-items-center rounded-full bg-white text-(--fg)">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="none" stroke="#e6dff5" strokeWidth="6" /><motion.circle cx="32" cy="32" r="27" fill="none" stroke={score >= 75 ? '#0b7a86' : score >= 50 ? '#e0a100' : '#d61f5c'} strokeWidth="6" strokeLinecap="round" initial={false} animate={{ pathLength: score / 100 }} transition={{ duration: 0.3, ease: 'easeOut' }} /></svg>
      <b className="text-sm">{score}%</b>
    </span>
  );
}

function Search() {
  const f = useFilters();
  const options = (key: string) => f.catalogue?.criteria.find((c) => c.key === key)?.options ?? [];
  const guests = Number(f.get('guests')) || 0;
  const single = (key: string) => options(key).map((o) => <button key={o.value} className={chip} aria-pressed={f.get(key) === o.value} onClick={() => f.set(key, f.get(key) === o.value ? '' : o.value)}>{o.label}</button>);
  return (
    <MotionConfig reducedMotion="user" transition={{ type: 'spring', duration: 0.5, bounce: 0.15 }}>
      <header className="flex items-center justify-between px-5 py-4 sm:px-8"><Link href="/mau/sac-mau" className="text-3xl font-extrabold text-(--accent) [font-family:var(--display)]">Nguyên Căn</Link><NavLinks className="rounded-full px-4 py-2 font-medium hover:bg-[#f1edfb]" /></header>
      <div className="sticky top-0 z-20 grid gap-2 bg-white py-3 shadow-[0_8px_16px_-14px_rgb(43_26_87/.5)]">
        <div className="flex items-center gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:flex-wrap sm:px-8" role="group" aria-label="Chuyến đi">
          <span className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-[#ffcb3d] font-semibold"><button className="size-11 text-xl" aria-label="Bớt một khách" disabled={!guests} onClick={() => f.set('guests', guests > 1 ? String(guests - 1) : '')}>−</button><span aria-live="polite" className="min-w-16 text-center">{guests ? `${guests} khách` : 'Số khách'}</span><button className="size-11 text-xl" aria-label="Thêm một khách" disabled={guests >= 60} onClick={() => f.set('guests', String(guests + 1))}>+</button></span>
          {single('groupType')}<span className="h-6 w-px shrink-0 bg-(--line)" />{single('purpose')}
        </div>
        <div className="flex items-center gap-2 overflow-x-auto px-5 py-1 [scrollbar-width:none] sm:flex-wrap sm:px-8" role="group" aria-label="Nơi đến và tiện ích">
          <FilterDialog f={f} catalogue={f.catalogue} className={`${chip} bg-(--accent)! text-white`}>Tất cả bộ lọc</FilterDialog>
          {single('city')}<span className="h-6 w-px shrink-0 bg-(--line)" />
          {options('amenities').filter((o) => QUICK.includes(o.value)).map((o) => <button key={o.value} className={chip} aria-pressed={f.all('amenities').includes(o.value)} onClick={() => f.toggle('amenities', o.value)}>{o.label}</button>)}
        </div>
      </div>
      <main className="px-5 pt-8 sm:px-8" aria-busy={f.busy}>
        <h1 className="text-4xl font-extrabold sm:text-5xl" aria-live="polite">{f.result ? `${f.result.total} căn cho hội bạn` : f.error ? 'Chưa tìm được' : 'Đang tìm…'}</h1>
        <Notice f={f} />
        <ol className="mt-6 grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {!f.result && !f.error && [1, 2, 3].map((i) => <li key={i} className="mau-wait h-96 rounded-[28px]" />)}
          <AnimatePresence mode="popLayout" initial={false}>
            {f.result?.items.map((item, i) => (
              <motion.li key={item.id} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} className="relative">
                <span className="relative block h-64 overflow-hidden rounded-[28px]"><Photo item={item} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" priority={i === 0} /></span>
                {item.score !== null && <span className="absolute top-3 left-3"><Ring score={item.score} /></span>}
                <h2 className="mt-3 text-2xl leading-tight font-bold"><Link href={detailHref(item, f.raw)} className="hover:underline after:absolute after:inset-0">{item.title}</Link></h2>
                <p className="text-(--mute)">{item.city}, {item.bedrooms} phòng ngủ, tới {item.maxGuests} khách</p>
                {item.reasons.length > 0 && <p className="mt-2 text-[#0b6670]">{item.reasons.slice(0, 2).map((r) => r.text).join(', ')}</p>}
                <p className="mt-2 text-lg font-bold">{money(item.nightlyPrice)} <span className="text-base font-normal">mỗi đêm</span></p>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      </main>
    </MotionConfig>
  );
}
export default function Page() { return <Suspense><Search /></Suspense>; }
