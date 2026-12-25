'use client';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { detailHref, FilterDialog, NavLinks, Notice, Photo, useFilters } from '@/components/mau/shared';
import { money } from '@/lib/format';

function Search() {
  const f = useFilters();
  const [picked, setPicked] = useState<string | null>(null);
  const items = f.result?.items ?? [];
  const current = items.find((i) => i.id === picked) ?? items[0];
  return (
    <MotionConfig reducedMotion="user">
      <header className="flex items-center justify-between border-b border-(--line) px-6 py-4 lg:px-10"><Link href="/mau/toi-gian" className="text-xl text-(--accent) [font-family:var(--display)]">Nguyên Căn</Link><div className="flex items-center gap-4 text-sm"><FilterDialog f={f} catalogue={f.catalogue} className="mau-quiet">Bộ lọc</FilterDialog><NavLinks className="py-2 hover:underline" /></div></header>
      <main className="grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1.35fr)]" aria-busy={f.busy}>
        <div className="px-6 py-8 lg:px-10">
          <h1 className="text-4xl font-light" aria-live="polite">{f.result ? `${f.result.total} căn dành cho bạn` : f.error ? 'Chưa tìm được' : 'Đang tìm…'}</h1>
          <Notice f={f} />
          <ol className={`mt-6 transition-opacity duration-150 ${f.busy ? 'opacity-60' : ''}`}>
            {!f.result && !f.error && [1, 2, 3, 4].map((i) => <li key={i} className="mau-wait mb-3 h-20" />)}
            {items.map((item) => (
              <li key={item.id} className="border-b border-(--line)">
                {/* Màn hình lớn: chỉ vào là xem trước, bấm là mở. Điện thoại: ảnh nằm ngay trong dòng. */}
                <Link href={detailHref(item, f.raw)} onMouseEnter={() => setPicked(item.id)} onFocus={() => setPicked(item.id)} data-on={item.id === current?.id} className="group grid grid-cols-[1fr_auto] items-baseline gap-x-6 py-5 lg:data-[on=true]:text-(--accent)">
                  <span className="relative col-span-2 mb-4 block h-56 overflow-hidden lg:hidden"><Photo item={item} sizes="100vw" /></span>
                  <span className="text-2xl [font-family:var(--display)]">{item.title}</span>
                  <span className="text-right text-lg">{item.score !== null ? `${item.score}%` : ''}</span>
                  <span className="text-sm text-(--mute)">{item.city}, {item.bedrooms} phòng ngủ, {item.maxGuests} khách</span>
                  <span className="text-right text-sm">{money(item.nightlyPrice)}</span>
                </Link>
              </li>
            ))}
          </ol>
        </div>
        <div className="sticky top-0 hidden h-[calc(100dvh-4.8rem)] lg:block">
          <AnimatePresence initial={false}>
            {current && <motion.div key={current.id} className="absolute inset-0 flex flex-col bg-(--panel)" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2, ease: 'easeOut' }}>
              <div className="relative min-h-0 flex-1"><Photo item={current} sizes="58vw" priority /></div>
              <div className="grid grid-cols-[1fr_1.3fr] gap-10 px-10 pt-7 pb-20">
                <div><h2 className="text-3xl leading-tight font-light">{current.title}</h2><p className="mt-2 text-(--mute)">{current.areaM2} m², {current.beds} giường, {current.bathrooms} phòng tắm</p><p className="mt-2">{money(current.total ?? current.nightlyPrice)} {current.total ? 'cho cả kỳ nghỉ' : 'mỗi đêm'}</p></div>
                <div className="text-sm">{current.score === null ? <p className="text-(--mute)">Mở bộ lọc và cho biết số khách để xem căn này hợp với bạn đến đâu.</p> : <dl className="grid gap-2">{current.reasons.slice(0, 4).map((r) => <div key={r.source + r.text} className="grid grid-cols-[1fr_4.5rem_2rem] items-center gap-3"><dt>{r.text}</dt><dd aria-hidden="true" className="h-1 bg-(--line)"><span className="block h-full origin-left bg-(--accent)" style={{ transform: `scaleX(${Math.min(1, r.points / 30)})` }} /></dd><dd className="text-right">{r.points}</dd></div>)}</dl>}{current.missing[0] && <p className="mt-3 text-(--mute)">Còn thiếu {current.missing[0].text.replace(/^Có /, '').toLowerCase()}</p>}</div>
              </div>
            </motion.div>}
          </AnimatePresence>
        </div>
      </main>
    </MotionConfig>
  );
}
export default function Page() { return <Suspense><Search /></Suspense>; }
