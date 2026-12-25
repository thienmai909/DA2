'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { Sentence } from '@/components/mau/sentence';
import { detailHref, FilterDialog, NavLinks, Notice, Photo, useFilters } from '@/components/mau/shared';
import { money } from '@/lib/format';

const PriceMap = dynamic(() => import('@/components/mau/map'), { ssr: false, loading: () => <div className="mau-wait h-full" /> });
const NONE: never[] = [];

function Search() {
  const f = useFilters();
  const [active, setActive] = useState<string | null>(null);
  const items = f.result?.items ?? NONE;
  // Bấm ghim trên bản đồ thì cuộn danh sách tới căn đó
  const fromMap = (id: string) => { setActive(id); document.getElementById(id)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); };
  return (
    <>
      <header className="tn-bar flex flex-wrap items-center gap-x-2 gap-y-3 px-5 py-4 sm:gap-x-8 sm:px-8">
        <Link href="/mau/thien-nhien" className="text-xl sm:text-2xl font-bold [font-family:var(--display)]">Nguyên Căn</Link>
        <Sentence f={f} className="order-last basis-full text-2xl leading-normal [font-family:var(--display)] xl:order-none xl:basis-auto" />
        <div className="ml-auto flex items-center sm:gap-2"><FilterDialog f={f} catalogue={f.catalogue} className="mau-quiet px-2! font-medium underline underline-offset-4">Thêm bộ lọc</FilterDialog><NavLinks className="px-2 py-2 hover:underline" /></div>
      </header>
      <main className="grid lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="order-2 px-5 sm:px-8 lg:order-1" aria-busy={f.busy}>
          <h1 className="pt-4 text-3xl font-bold" aria-live="polite">{f.result ? `${f.result.total} căn hợp với câu của bạn` : f.error ? 'Chưa tìm được' : 'Đang tìm…'}</h1>
          <Notice f={f} />
          <ol className={`mt-5 grid gap-8 transition-opacity duration-150 ${f.busy ? 'opacity-60' : ''}`}>
            {!f.result && !f.error && [1, 2, 3].map((i) => <li key={i} className="mau-wait h-60 rounded-xl" />)}
            {items.map((item, i) => (
              <li key={item.id} id={item.id} onMouseEnter={() => setActive(item.id)} onFocus={() => setActive(item.id)} className="group relative grid gap-4 sm:grid-cols-[minmax(0,15rem)_1fr]">
                <span className="relative block h-56 overflow-hidden rounded-[12px_48px_12px_12px] sm:h-full sm:min-h-56"><Photo item={item} sizes="(min-width: 640px) 240px, 100vw" priority={i === 0} /></span>
                <div className="min-w-0 pb-2">
                  <h2 className="text-2xl font-bold"><Link href={detailHref(item, f.raw)} className="group-hover:underline after:absolute after:inset-0">{item.title}</Link></h2>
                  <p className="text-(--mute)">{item.city}, {item.bedrooms} phòng ngủ, tối đa {item.maxGuests} khách</p>
                  {item.score !== null && <p className="mt-3"><b className="text-xl">Hợp {item.score}%.</b> {item.reasons.slice(0, 2).map((r) => r.text).join('. ')}{item.reasons.length > 0 && '.'}</p>}
                  {item.missing[0] && <p className="text-(--mute)">Còn thiếu {item.missing[0].text.replace(/^Có /, '').toLowerCase()}.</p>}
                  <p className="mt-3 text-xl"><b>{money(item.nightlyPrice)}</b> mỗi đêm</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
        <div className="order-1 h-64 lg:sticky lg:top-0 lg:order-2 lg:h-dvh"><PriceMap items={items} active={active} onActive={fromMap} /></div>
      </main>
    </>
  );
}
export default function Page() { return <Suspense><Search /></Suspense>; }
