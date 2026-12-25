'use client';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type FormEvent, Suspense, useState } from 'react';
import { detailHref, NavLinks, Photo, useFilters } from '@/components/mau/shared';
import { money } from '@/lib/format';

function Home() {
  const f = useFilters();
  const router = useRouter();
  const [index, setIndex] = useState(0);
  const villas = f.result?.items.filter((i) => i.type === 'VILLA').slice(0, 5) ?? [];
  const villa = villas[index];
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const p = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) if (v) p.append(k, String(v));
    router.push(`/mau/toi-gian/tim?${p}`);
  }
  const field = 'h-12 w-full border-b border-(--line) bg-transparent';
  return (
    <MotionConfig reducedMotion="user">
      <main className="grid min-h-dvh lg:grid-cols-[minmax(22rem,30vw)_1fr]">
        <div className="order-2 flex flex-col px-6 py-6 lg:order-1 lg:px-10">
          <header className="hidden items-center justify-between lg:flex"><Link href="/mau/toi-gian" className="text-xl text-(--accent) [font-family:var(--display)]">Nguyên Căn</Link><NavLinks className="py-2 text-sm hover:underline" /></header>
          <div className="my-auto py-8 lg:min-h-80">
            {!villa && <p role="status">{f.error || 'Đang tải…'}</p>}
            <AnimatePresence mode="wait" initial={false}>
              {villa && <motion.div key={villa.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}>
                <h1 className="text-[clamp(2.4rem,4vw,3.8rem)] leading-[1.12] font-light">{villa.title}</h1>
                <p className="mt-5 text-(--mute)">{villa.city}. {villa.bedrooms} phòng ngủ, {villa.areaM2} m², cho {villa.maxGuests} khách.</p>
                <p className="mt-2">{money(villa.nightlyPrice)} mỗi đêm</p>
                <Link href={detailHref(villa)} className="mau-primary mt-8 inline-flex items-center">Xem căn này</Link>
              </motion.div>}
            </AnimatePresence>
          </div>
          <form onSubmit={submit} className="grid grid-cols-2 gap-x-6 gap-y-4">
            <label className="text-sm text-(--mute)">Nơi đến<select name="city" className={`${field} text-base text-(--fg)`}><option value="">Tất cả</option>{f.catalogue?.criteria.find((c) => c.key === 'city')?.options?.map((o) => <option key={o.value}>{o.value}</option>)}</select></label>
            <label className="text-sm text-(--mute)">Số khách<input name="guests" type="number" inputMode="numeric" autoComplete="off" min={1} max={60} placeholder="Ví dụ 8…" className={`${field} text-base text-(--fg)`} /></label>
            <button className="mau-primary col-span-2">Tìm nhà</button>
          </form>
        </div>
        <div className="relative order-1 h-[58dvh] overflow-hidden bg-(--line) lg:sticky lg:top-0 lg:order-2 lg:h-dvh">
          <AnimatePresence initial={false}>{villa && <motion.div key={villa.id} className="absolute inset-0" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3, ease: 'easeOut' }}><Photo item={villa} sizes="(min-width: 1024px) 70vw, 100vw" priority /></motion.div>}</AnimatePresence>
          <div className="absolute inset-x-0 top-0 flex items-center justify-between bg-gradient-to-b from-black/75 to-transparent px-6 pt-4 pb-8 text-white lg:hidden"><span className="text-xl [font-family:var(--display)]">Nguyên Căn</span><NavLinks className="py-2 text-sm" /></div>
          <div className="absolute right-4 bottom-4 flex gap-2 lg:right-8 lg:bottom-20" role="group" aria-label="Chọn căn để ngắm">
            {villas.map((v, i) => <button key={v.id} onClick={() => setIndex(i)} aria-pressed={i === index} aria-label={v.title} className="relative h-14 w-14 overflow-hidden opacity-75 ring-1 ring-white/60 hover:opacity-100 aria-pressed:opacity-100 aria-pressed:ring-3 aria-pressed:ring-white lg:h-16 lg:w-24"><Photo item={v} sizes="96px" /></button>)}
          </div>
        </div>
      </main>
    </MotionConfig>
  );
}
export default function Page() { return <Suspense><Home /></Suspense>; }
