'use client';
import { motion, MotionConfig } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { Photo } from '@/components/photo';
import { ErrorNote, Rating } from '@/components/ui';
import { addDays, money, todayIso } from '@/lib/format';
import { PHOTO } from '@/lib/photo';
import { useSearch } from '@/lib/search';

const MOODS = [
  { text: 'Quẩy tới sáng', sub: 'Karaoke, BBQ, cả hội 12 người', q: 'groupType=friends&purpose=party&guests=12', color: 'bg-sea text-white sm:col-span-2 sm:row-span-2', big: true, photo: PHOTO.party, cut: 'hidden sm:block inset-x-0 top-0 h-[58%] rounded-b-[50%_18%]' },
  { text: 'Cả nhà cùng đi', sub: 'Có ông bà và các bé', q: 'groupType=family&guests=8&children=2&elderly=2', color: 'bg-pale sm:col-span-2', photo: PHOTO.lake, cut: 'inset-y-0 right-0 w-[32%] rounded-l-[30%_50%] sm:w-[45%]' },
  { text: 'Hai đứa mình', sub: 'Nhỏ xinh, yên tĩnh', q: 'groupType=couple&purpose=relax&guests=2', color: 'bg-aqua', photo: PHOTO.beach, cut: '-top-8 -right-8 size-36 rounded-full' },
  { text: 'Chạy deadline', sub: 'Wifi, bàn làm việc', q: 'purpose=work&guests=4', color: 'bg-cadet', photo: PHOTO.forest, cut: '-top-8 -right-8 size-36 rounded-full' },
];

export default function Page() {
  const router = useRouter();
  const { catalogue, result, error } = useSearch('sort=rating');
  const [checkIn, setCheckIn] = useState('');
  const rated = result?.items.filter((i) => i.ratingCount > 0).slice(0, 6);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    router.push(`/tim?${new URLSearchParams([...new FormData(e.currentTarget)].filter(([, v]) => v) as [string, string][])}`);
  }
  return (
    <MotionConfig reducedMotion="user">
      {/* Mảng xanh ngọc tràn hai mép, ô tìm kiếm nằm vắt qua mép dưới */}
      <section className="bleed shell relative bg-turquoise sm:mb-10">
        <div className="absolute inset-y-0 right-0 hidden w-[44%] overflow-hidden rounded-l-[45%_60%] lg:block"><Photo src={PHOTO.hero} sizes="44vw" first /></div>
        <div className="relative pt-8 sm:pt-14">
          <h1 className="max-w-[12ch] text-[clamp(2.9rem,7vw,5.8rem)] leading-[1.04]">Cuối tuần này bạn muốn gì?</h1>
          <form onSubmit={submit} className="mt-8 mb-6 grid grid-cols-2 items-end gap-3 rounded-[28px] bg-white p-4 shadow-[0_18px_40px_-18px_rgb(11_59_64/.45)] sm:-mb-10 sm:mt-14 sm:p-5 lg:grid-cols-[1.4fr_1fr_1fr_.8fr_auto]">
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
            <motion.div key={m.text} className={`relative overflow-hidden rounded-[28px] ${m.color}`} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} whileTap={{ scale: 0.98 }} transition={{ type: 'spring', duration: 0.5, bounce: 0.2, delay: i * 0.06 }}>
              <span className={`absolute overflow-hidden ${m.cut}`}><Photo src={m.photo} sizes={m.big ? '50vw' : '(min-width: 640px) 25vw, 45vw'} /></span>
              <Link href={`/tim?${m.q}`} className="absolute inset-0 flex flex-col justify-end rounded-[28px] p-6 -outline-offset-4 hover:underline"><span className={`font-display leading-none font-extrabold ${m.big ? 'text-4xl sm:text-6xl' : 'text-3xl'}`}>{m.text}</span><span className="mt-2">{m.sub}</span></Link>
            </motion.div>
          ))}
        </div>
      </section>

      <section className="mt-16">
        <div className="flex items-baseline justify-between gap-4"><h2 className="text-3xl sm:text-4xl">Được khách khen nhiều</h2><Link href="/tim?sort=rating" className="shrink-0 py-2 font-semibold text-sea underline underline-offset-4">Xem tất cả</Link></div>
        <ErrorNote text={error} />
        <ul className="-mx-4 mt-5 flex snap-x scroll-px-4 gap-4 overflow-x-auto px-4 pb-4">
          {!result && !error && [1, 2, 3, 4].map((i) => <li key={i} className="wait h-96 w-72 shrink-0" />)}
          {rated?.map((item) => <li key={item.id} className="relative w-72 shrink-0 snap-start"><span className="relative block h-72 overflow-hidden rounded-[28px]"><Photo src={item.cover} alt={`Ảnh ${item.title}`} sizes="288px" /></span><h3 className="mt-3 font-display text-xl font-bold"><Link href={`/properties/${item.id}`} className="hover:underline after:absolute after:inset-0">{item.title}</Link></h3><p className="text-mute">{item.city}</p><Rating avg={item.ratingAvg} count={item.ratingCount} /><p className="font-bold">{money(item.nightlyPrice)} <span className="font-normal">mỗi đêm</span></p></li>)}
        </ul>
      </section>
    </MotionConfig>
  );
}
