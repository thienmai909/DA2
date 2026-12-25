'use client';
import { motion, MotionConfig } from 'motion/react';
import Link from 'next/link';
import { Suspense } from 'react';
import { detailHref, NavLinks, Photo, useFilters } from '@/components/mau/shared';
import { money } from '@/lib/format';
import { PHOTO } from '@/lib/photos';

const MOODS = [
  { text: 'Quẩy tới sáng', sub: 'Karaoke, BBQ, cả hội 12 người', q: 'groupType=friends&purpose=party&guests=12', c: 'bg-[#d61f5c] text-white sm:col-span-2 sm:row-span-2', big: true, photo: PHOTO.deck, cut: 'hidden sm:block inset-x-0 top-0 h-[58%] rounded-b-[50%_18%]' },
  { text: 'Cả nhà cùng đi', sub: 'Có ông bà và các bé', q: 'groupType=family&guests=8&children=2&elderly=2', c: 'bg-[#ffcb3d] text-[#2b1a57] sm:col-span-2', photo: PHOTO.lake, cut: 'inset-y-0 right-0 w-[32%] sm:w-[45%] rounded-l-[30%_50%]' },
  { text: 'Hai đứa mình', sub: 'Nhỏ xinh, yên tĩnh', q: 'groupType=couple&purpose=relax&guests=2', c: 'bg-[#0b7a86] text-white', photo: PHOTO.beach, cut: '-top-8 -right-8 size-36 rounded-full' },
  { text: 'Chạy deadline', sub: 'Wifi, bàn làm việc', q: 'purpose=work&guests=4', c: 'bg-[#4b2e9b] text-white', photo: PHOTO.forest, cut: '-top-8 -right-8 size-36 rounded-full' },
];

function Home() {
  const f = useFilters();
  return (
    <MotionConfig reducedMotion="user">
      <header className="flex items-center justify-between px-5 py-4 sm:px-8"><Link href="/mau/sac-mau" className="text-3xl font-extrabold text-(--accent) [font-family:var(--display)]">Nguyên Căn</Link><NavLinks className="rounded-full px-4 py-2 font-medium hover:bg-[#f1edfb]" /></header>
      <main className="px-5 sm:px-8">
        <h1 className="mt-4 max-w-[14ch] text-[clamp(2.8rem,8vw,6.5rem)] leading-[1.02] font-extrabold">Cuối tuần này bạn muốn gì?</h1>
        <div className="mt-8 grid auto-rows-[11rem] gap-3 sm:grid-cols-4 sm:auto-rows-[13rem]">
          {MOODS.map((m, i) => (
            <motion.div key={m.text} className={`relative overflow-hidden rounded-[28px] ${m.c}`} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} whileTap={{ scale: 0.98 }} transition={{ type: 'spring', duration: 0.5, bounce: 0.2, delay: i * 0.06 }}>
              <span className={`absolute overflow-hidden ${m.cut}`}><Photo src={m.photo} sizes={m.big ? '50vw' : '(min-width: 640px) 25vw, 45vw'} priority={m.big} /></span>
              <Link href={`/mau/sac-mau/tim?${m.q}`} className="absolute inset-0 flex flex-col justify-end p-6 hover:underline"><span className={`leading-none font-extrabold [font-family:var(--display)] ${m.big ? 'text-4xl sm:text-6xl' : 'text-3xl'}`}>{m.text}</span><span className="mt-2">{m.sub}</span></Link>
            </motion.div>
          ))}
        </div>
        <div className="mt-16 flex items-baseline justify-between gap-4"><h2 className="text-4xl font-extrabold">Được khách khen nhiều</h2><Link href="/mau/sac-mau/tim?sort=rating" className="shrink-0 py-2 font-semibold underline underline-offset-4">Xem tất cả</Link></div>
        {f.error && <p role="alert">{f.error}</p>}
        <ul className="-mx-5 mt-5 flex snap-x scroll-px-5 gap-4 overflow-x-auto px-5 pb-4 sm:-mx-8 sm:scroll-px-8 sm:px-8">
          {f.result?.items.filter((i) => i.ratingCount > 0).slice(0, 6).map((item) => <li key={item.id} className="relative w-72 shrink-0 snap-start"><span className="relative block h-80 overflow-hidden rounded-[28px]"><Photo item={item} sizes="288px" /></span><Link href={detailHref(item)} className="mt-3 block text-xl font-bold hover:underline after:absolute after:inset-0 [font-family:var(--display)]">{item.title}</Link><p>{item.city}, ★ {item.ratingAvg.toLocaleString('vi-VN')}</p><p className="font-semibold">{money(item.nightlyPrice)} mỗi đêm</p></li>)}
        </ul>
      </main>
    </MotionConfig>
  );
}
export default function Page() { return <Suspense><Home /></Suspense>; }
