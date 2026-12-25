'use client';
import { motion, MotionConfig, useReducedMotion, useScroll, useTransform } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { Photo } from '@/components/photo';
import { ErrorNote, Rating } from '@/components/ui';
import { addDays, money, todayIso } from '@/lib/format';
import { PHOTO } from '@/lib/photo';
import { useSearch } from '@/lib/search';

const MOODS = [
  { text: 'Quẩy tới sáng', sub: 'Karaoke, BBQ, cả hội 12 người', q: 'groupType=friends&purpose=party&guests=12', color: 'bg-linear-to-b from-sea to-deep text-white sm:col-span-2 sm:row-span-2', big: true, photo: PHOTO.party, cut: 'hidden sm:block inset-x-0 top-0 h-[58%] rounded-b-[50%_18%]' },
  { text: 'Cả nhà cùng đi', sub: 'Có ông bà và các bé', q: 'groupType=family&guests=8&children=2&elderly=2', color: 'bg-linear-to-br from-[#d3fafa] to-[#8ee5ee] sm:col-span-2', photo: PHOTO.lake, cut: 'inset-y-0 right-0 w-[32%] rounded-l-[30%_50%] sm:w-[45%]' },
  { text: 'Hai đứa mình', sub: 'Nhỏ xinh, yên tĩnh', q: 'groupType=couple&purpose=relax&guests=2', color: 'bg-linear-to-br from-[#a6ffe2] to-[#5fdcb4]', photo: PHOTO.beach, cut: '-top-8 -right-8 size-36 rounded-full' },
  { text: 'Chạy deadline', sub: 'Wifi, bàn làm việc', q: 'purpose=work&guests=4', color: 'bg-linear-to-br from-[#a3dfe5] to-[#5fb3bc]', photo: PHOTO.forest, cut: '-top-8 -right-8 size-36 rounded-full' },
];

export default function Page() {
  const router = useRouter();
  const { catalogue, result, error } = useSearch('sort=rating');
  const [checkIn, setCheckIn] = useState('');
  const top = result?.items[0];
  const still = useReducedMotion();
  const { scrollY } = useScroll();
  const far = useTransform(scrollY, [0, 600], [0, still ? 0 : 70]);
  const near = useTransform(scrollY, [0, 600], [0, still ? 0 : -50]);
  const rated = result?.items.filter((i) => i.ratingCount > 0).slice(0, 6);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    router.push(`/tim?${new URLSearchParams([...new FormData(e.currentTarget)].filter(([, v]) => v) as [string, string][])}`);
  }
  return (
    <MotionConfig reducedMotion="user">
      {/* Các lớp trôi với tốc độ khác nhau khi cuộn: ảnh lớn ở xa, thẻ căn nhà ở gần */}
      <section className="water bleed shell relative overflow-x-clip pt-18 sm:mb-12">
        <svg viewBox="0 0 1440 220" preserveAspectRatio="none" aria-hidden="true" className="bleed absolute inset-x-0 bottom-0 h-40 w-full sm:h-56"><path d="M0 90C240 10 420 150 720 100S1200 10 1440 80V220H0Z" fill="#00a3a8" opacity=".35" /><path d="M0 150C260 90 520 200 800 150S1240 90 1440 140V220H0Z" fill="#00727a" opacity=".55" /></svg>
        <div className="relative pt-6 sm:pt-12">
          <div className="absolute top-2 right-0 hidden h-[21.5rem] w-[47%] lg:block">
            <motion.div style={{ y: far }} className="absolute inset-y-0 right-0 w-[88%] overflow-hidden rounded-[45%_28px_28px_38%/50%_28px_28px_45%] shadow-high"><Photo src={PHOTO.hero} sizes="42vw" first /></motion.div>
            {top && <motion.div style={{ y: near }} className="absolute bottom-10 left-0 w-60"><Link href={`/properties/${top.id}`} className="lift block rounded-3xl bg-white p-2.5 shadow-high!"><span className="relative block h-28 overflow-hidden rounded-2xl"><Photo src={top.cover} sizes="240px" /></span><span className="block px-2 pt-2 pb-1"><b className="block font-display text-lg leading-tight">{top.title}</b><Rating avg={top.ratingAvg} count={top.ratingCount} /></span></Link></motion.div>}
          </div>
          <h1 className="relative max-w-[12ch] text-[clamp(2.9rem,7vw,5.8rem)] leading-[1.04]">Cuối tuần này bạn muốn gì?</h1>
          <form onSubmit={submit} className="relative mt-8 mb-6 grid grid-cols-2 items-end gap-3 rounded-[28px] bg-white p-4 shadow-high sm:-mb-12 sm:mt-20 sm:p-5 lg:grid-cols-[1.4fr_1fr_1fr_.8fr_auto]">
            <label className="col-span-2 lg:col-span-1"><span className="label">Nơi đến</span><select className="field" name="city"><option value="">Đi đâu cũng được</option>{catalogue?.criteria.find((c) => c.key === 'city')?.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
            <label><span className="label">Nhận phòng</span><input className="field" type="date" name="checkIn" min={todayIso()} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} /></label>
            <label><span className="label">Trả phòng</span><input className="field" type="date" name="checkOut" min={addDays(checkIn || todayIso(), 1)} required={!!checkIn} /></label>
            <label className="max-lg:col-span-1"><span className="label">Số khách</span><input className="field" type="number" inputMode="numeric" name="guests" min={1} max={60} placeholder="Ví dụ 8" /></label>
            <button className="btn-go">Tìm nhà</button>
          </form>
        </div>
      </section>

      <section className="mt-12 sm:mt-14">
        <h2 className="text-3xl sm:text-4xl">Chọn theo tâm trạng</h2>
        <div className="mt-5 grid auto-rows-[10.5rem] gap-3 sm:auto-rows-[13rem] sm:grid-cols-4">
          {MOODS.map((m, i) => (
            <motion.div key={m.text} className={`group relative rounded-[28px] ${m.color} ${m.big ? 'shadow-mid' : 'shadow-low'}`} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} whileHover={{ y: -6 }} whileTap={{ scale: 0.98 }} transition={{ type: 'spring', duration: 0.5, bounce: 0.2, delay: i * 0.06 }}>
              <span className="absolute inset-0 overflow-hidden rounded-[28px]">
              <span className={`absolute overflow-hidden shadow-mid ${m.cut}`}><span className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-106"><Photo src={m.photo} sizes={m.big ? '50vw' : '(min-width: 640px) 25vw, 45vw'} /></span></span></span>
              <Link href={`/tim?${m.q}`} className="absolute inset-0 flex flex-col justify-end rounded-[28px] p-6 -outline-offset-4 hover:underline"><span className={`font-display leading-none font-extrabold ${m.big ? 'text-4xl sm:text-6xl' : 'text-3xl'}`}>{m.text}</span><span className="mt-2">{m.sub}</span></Link>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="depths bleed shell relative mt-28 pt-6 pb-4">
        <svg viewBox="0 0 1440 90" preserveAspectRatio="none" aria-hidden="true" className="bleed absolute inset-x-0 bottom-[calc(100%-1px)] h-14 w-full sm:h-20"><path d="M0 60C260 0 480 90 760 50S1230 0 1440 45V90H0Z" className="fill-deep" /></svg>
        <div className="relative">
        <div className="flex items-baseline justify-between gap-4"><h2 className="text-3xl sm:text-4xl">Được khách khen nhiều</h2><Link href="/tim?sort=rating" className="shrink-0 py-2 font-semibold text-pale underline underline-offset-4">Xem tất cả</Link></div>
        <ErrorNote text={error} />
        <ul className="-mx-4 mt-3 flex snap-x scroll-px-4 gap-5 overflow-x-auto px-4 pt-4 pb-10 [scrollbar-color:var(--color-sea)_transparent]">
          {!result && !error && [1, 2, 3, 4].map((i) => <li key={i} className="wait h-96 w-72 shrink-0" />)}
          {rated?.map((item) => <li key={item.id} className="lift relative w-72 shrink-0 snap-start rounded-[28px] bg-white p-3 text-ink shadow-high!"><span className="relative block h-60 overflow-hidden rounded-[20px]"><Photo src={item.cover} alt={`Ảnh ${item.title}`} sizes="288px" /></span><div className="px-2 pb-2"><h3 className="mt-3 font-display text-xl font-bold"><Link href={`/properties/${item.id}`} className="hover:underline after:absolute after:inset-0">{item.title}</Link></h3><p className="text-mute">{item.city}</p><Rating avg={item.ratingAvg} count={item.ratingCount} /><p className="font-bold">{money(item.nightlyPrice)} <span className="font-normal">mỗi đêm</span></p></div></li>)}
        </ul>
        </div>
      </section>
    </MotionConfig>
  );
}
