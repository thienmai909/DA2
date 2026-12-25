'use client';
import { MotionConfig } from 'motion/react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Deep } from '@/components/motion-bg';
import { Moods } from '@/components/moods';
import { Photo } from '@/components/photo';
import { SearchIcon, TripFields } from '@/components/trip-fields';
import { ErrorNote, Rating } from '@/components/ui';
import { money } from '@/lib/format';
import { PHOTO } from '@/lib/photo';
import { PLACES } from '@/lib/site';
import { useSearch } from '@/lib/search';
import { citiesOf, setTrip, tripUrl, useTrip } from '@/lib/trip';

export default function Page() {
  const router = useRouter();
  const { catalogue, result, error } = useSearch('sort=rating&ads=0');
  const top = result?.items[0];
  const rated = result?.items.filter((i) => i.ratingCount > 0).slice(0, 6);
  const trip = useTrip();
  // Chỉ nêu nơi đang có căn, ảnh lấy từ căn được đánh giá cao nhất ở đó
  const places = catalogue ? citiesOf(catalogue).filter((c) => PLACES.some((p) => p.city === c.value)) : [];
  return (
    <MotionConfig reducedMotion="user">
      {/* Các lớp trôi với tốc độ khác nhau khi cuộn: ảnh lớn ở xa, thẻ căn nhà ở gần */}
      <section className="bleed shell relative overflow-x-clip pt-17">
        <div className="relative pt-6 sm:pt-12">
          <div className="absolute top-2 right-0 hidden h-[21.5rem] w-[47%] lg:block">
            <div className="far absolute inset-y-0 right-0 w-[88%] overflow-hidden rounded-[45%_28px_28px_38%/50%_28px_28px_45%] shadow-high"><Photo src={PHOTO.hero} sizes="42vw" first /></div>
            {top && <div className="near absolute bottom-10 left-0 w-60"><Link href={`/properties/${top.id}`} className="lift block rounded-3xl bg-card p-2.5 shadow-high!"><span className="relative block h-28 overflow-hidden rounded-2xl"><Photo src={top.cover} sizes="240px" /></span><span className="block px-2 pt-2 pb-1"><b className="block font-display text-lg leading-tight">{top.title}</b><Rating avg={top.ratingAvg} count={top.ratingCount} /></span></Link></div>}
          </div>
          <h1 className="relative max-w-[12ch] text-[clamp(2.9rem,7vw,5.8rem)] leading-[1.04]">Cuối tuần này bạn muốn gì?</h1>
          <div className="relative mt-8 sm:mt-20">
            <TripFields trip={trip} set={setTrip} catalogue={catalogue} look="big" flow onSubmit={() => router.push(tripUrl(trip))}>
              <button className="btn-go gap-2.5 text-lg max-sm:mt-2 max-sm:min-h-14 max-sm:rounded-[20px] sm:px-6 lg:px-8"><SearchIcon />Tìm nhà</button>
            </TripFields>
          </div>
        </div>
      </section>

      <section className="mt-24 sm:mt-36">
        <h2 className="rise text-3xl sm:text-4xl">Chọn theo tâm trạng</h2>
        <Moods catalogue={catalogue} />
      </section>

      {places.length > 1 && <section className="mt-28 sm:mt-40">
        <h2 className="rise text-3xl sm:text-4xl">Từ núi ra biển</h2>
        <ul className="descent mt-6">
          {places.map((p) => <li key={p.value} className="rise"><Link href={`/tim?city=${encodeURIComponent(p.value)}`} className="lift group block rounded-[28px] bg-card p-2.5"><span className="relative block h-36 overflow-hidden rounded-[20px] sm:h-52"><Photo src={p.cover ?? null} sizes="(min-width: 1024px) 24vw, 50vw" /></span><span className="block px-2 pt-3 pb-2"><b className="block font-display text-2xl leading-tight transition-colors group-hover:text-sea">{p.label}</b><span className="text-mute max-sm:text-sm">{p.text}</span></span></Link></li>)}
        </ul>
      </section>}

      <section className="depths bleed shell relative mt-44 pt-6 pb-4">
        <Deep />
        <div className="relative">
        <div className="rise flex items-baseline justify-between gap-4"><h2 className="text-3xl sm:text-4xl">Được khách khen nhiều</h2><Link href="/tim?sort=rating" className="shrink-0 rounded-full bg-white/12 px-4 py-2.5 font-semibold text-white transition-colors hover:bg-white/22">Xem tất cả</Link></div>
        <ErrorNote text={error} />
        <Shelf>
          {!result && !error && [1, 2, 3, 4].map((i) => <li key={i} className="wait h-96 w-72 shrink-0" />)}
          {rated?.map((item) => <li key={item.id} className="w-72 shrink-0 snap-start"><div className="lift group relative h-full rounded-[28px] bg-card p-3 text-ink shadow-high!"><span className="relative block h-60 overflow-hidden rounded-[20px]"><Photo src={item.cover} alt={`Ảnh ${item.title}`} sizes="288px" /></span><div className="px-2 pb-2"><h3 className="mt-3 font-display text-xl font-bold"><Link href={`/properties/${item.id}`} className="transition-colors group-hover:text-sea after:absolute after:inset-0">{item.title}</Link></h3><p className="text-mute">{item.city}</p><Rating avg={item.ratingAvg} count={item.ratingCount} /><p className="font-bold">{money(item.nightlyPrice)} <span className="font-normal">mỗi đêm</span></p></div></div></li>)}
        </Shelf>
        </div>
      </section>
    </MotionConfig>
  );
}

/** Hàng thẻ vuốt ngang. Thanh cuộn đã ẩn nên khi còn thẻ khuất thì có nút bấm cho người dùng chuột. */
function Shelf({ children }: { children: ReactNode }) {
  const row = useRef<HTMLUListElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    const el = row.current!;
    const check = () => setMore(el.scrollWidth > el.clientWidth + 1);
    check();
    const size = new ResizeObserver(check);
    size.observe(el);
    return () => size.disconnect();
  }, [children]);
  const go = (way: number) => row.current!.scrollBy({ left: way * 308, behavior: 'smooth' });
  return (
    <>
      <ul ref={row} className="row-in -mx-4 mt-3 flex snap-x scroll-px-4 gap-5 overflow-x-auto px-4 pt-4 pb-10 [scrollbar-width:none]">{children}</ul>
      {more && <div className="-mt-4 mb-4 flex justify-end gap-2 max-sm:hidden"><button type="button" aria-label="Các căn trước" className="btn-quiet size-11 p-0! text-ink" onClick={() => go(-1)}>←</button><button type="button" aria-label="Các căn tiếp theo" className="btn-quiet size-11 p-0! text-ink" onClick={() => go(1)}>→</button></div>}
    </>
  );
}
