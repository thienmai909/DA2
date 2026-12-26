'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';
import { HOME_GRID, HomeCard, HomeCardWait } from '@/components/home-card';
import { setStill, useStill } from '@/components/motion';
import { Photo } from '@/components/photo';
import { Budget } from '@/components/range';
import { Tabs } from '@/components/tabs';
import { SearchIcon, TripFields } from '@/components/trip-fields';
import { ErrorNote } from '@/components/ui';
import { money } from '@/lib/format';
import { PHOTO } from '@/lib/photo';
import { recall, runSearch, useCatalogue } from '@/lib/search';
import { PLACES } from '@/lib/site';
import { citiesOf, setTrip, tripUrl, useTrip } from '@/lib/trip';
import type { Catalogue, SearchResult } from '@/lib/types';

/** Ảnh lớn đầu trang, đổi sau mỗi 7 giây */
const SLIDES = [PHOTO.hero, PHOTO.family, PHOTO.party];
/** Tiện ích hay cần nhất, chọn được ngay ở khung tìm kiếm */
const QUICK = ['pool', 'bbq', 'kitchen', 'karaoke', 'sea_view'];
const OCCASIONS = [
  { text: 'Quẩy cùng hội bạn', sub: '12 người, có karaoke và chỗ nướng BBQ', q: 'groupType=friends&purpose=party&guests=12&amenities=karaoke&amenities=bbq', photo: PHOTO.party },
  { text: 'Cả nhà ba thế hệ', sub: '8 người, có phòng ngủ tầng trệt cho ông bà', q: 'groupType=family&guests=8&children=2&elderly=2&amenities=ground_floor_room', photo: PHOTO.family },
  { text: 'Trốn phố hai người', sub: 'Homestay yên tĩnh để nghỉ dưỡng', q: 'groupType=couple&purpose=relax&guests=2&propertyType=HOMESTAY', photo: PHOTO.couple },
  { text: 'Mang việc đi xa', sub: '4 người, có wifi và bàn làm việc', q: 'purpose=work&guests=4&amenities=wifi&amenities=workspace', photo: PHOTO.work },
];
const FEATURED = [
  { text: 'Khách khen nhiều', q: 'sort=rating' },
  { text: 'Giá nhẹ nhất', q: 'sort=price' },
  { text: 'Có bể bơi', q: 'amenities=pool&sort=rating' },
  { text: 'Đoàn từ 12 người', q: 'guests=12&sort=rating' },
];
const SETS = [
  { title: 'Villa cho cả đoàn', text: 'Nhiều phòng ngủ, sân rộng, đủ chỗ để không ai phải ở riêng.', q: 'propertyType=VILLA&sort=rating', color: '#16284c', mark: '#ffb547' },
  { title: 'Homestay cho chuyến đi gọn', text: 'Vừa vặn cho gia đình nhỏ hoặc nhóm bạn thân, giá dễ chịu hơn.', q: 'propertyType=HOMESTAY&sort=rating', color: '#0b3048', mark: '#b9f12f' },
];
const STEPS = [
  ['Nói nhu cầu', 'Chọn điểm đến, ngày ở, số người và những thứ căn nhà phải có.'],
  ['Xem mức phù hợp', 'Mỗi căn có điểm và lý do. Đánh dấu tối đa 3 căn để so sánh.'],
  ['Đặt cọc giữ lịch', 'Chủ nhà xác nhận, bạn theo dõi từng bước ở Đơn của tôi.'],
] as const;
const FAQ = [
  ['Điểm phù hợp được tính thế nào?', 'Hệ thống suy ra điều nhóm bạn cần từ số người, trẻ em, người lớn tuổi, mục đích và ngày ở, rồi cộng điểm cho từng điều căn nhà đáp ứng. Lý do được ghi ngay dưới tên căn. Căn không đạt điều bạn bắt buộc sẽ không hiện ra.'],
  ['Đặt cọc bao nhiêu và giữ chỗ được bao lâu?', 'Tỷ lệ cọc do từng căn đặt, số tiền hiện rõ trước khi bạn bấm đặt. Sau khi bạn tạo đơn, lịch được giữ tạm trong thời gian ngắn để bạn đặt cọc, quá hạn thì đơn tự hủy và không mất phí.'],
  ['Hủy đơn thì được hoàn bao nhiêu?', 'Hủy trước ngày nhận phòng từ 7 ngày được hoàn đủ tiền cọc, từ 3 đến 6 ngày hoàn một nửa, muộn hơn thì không hoàn. Nếu chủ nhà hủy, bạn luôn được hoàn đủ.'],
  ['Ai được viết đánh giá?', 'Chỉ khách có đơn đã hoàn thành mới viết được, mỗi đơn một lần.'],
  ['Nhãn "Tài trợ" nghĩa là gì?', 'Chủ nhà trả phí để căn được đưa lên trước. Căn đó vẫn phải khớp yêu cầu của bạn, và điểm phù hợp không đổi.'],
] as const;

/** Chạy nhiều lượt tìm cùng lúc. Lượt nào lỗi thì trả về null, phần đó tự ẩn hoặc dùng ảnh dự phòng. ads=0: xếp hạng thật, không xen quảng cáo. */
function useSearches(list: string[], catalogue: Catalogue | null) {
  const key = list.join('|');
  const [found, setFound] = useState<(SearchResult | null)[] | null>(null);
  useEffect(() => {
    if (!catalogue) return;
    let live = true;
    const all = key.split('|').map((q) => `${q}&ads=0`);
    const old = all.map(recall);
    if (old.every(Boolean)) setFound(old);
    Promise.all(all.map((q) => runSearch(q, catalogue).catch(() => null))).then((r) => { if (live) setFound(r); });
    return () => { live = false; };
  }, [key, catalogue]);
  return found;
}

function Hero({ children }: { children: ReactNode }) {
  const [at, setAt] = useState(0);
  const still = useStill();
  // Ảnh sau chỉ tải khi trang đã xong, để ảnh đầu hiện nhanh trên mạng điện thoại
  const [more, setMore] = useState(false);
  useEffect(() => { const t = setTimeout(() => setMore(true), 2500); return () => clearTimeout(t); }, []);
  useEffect(() => {
    if (still || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const t = setInterval(() => { if (!document.hidden) setAt((i) => (i + 1) % SLIDES.length); }, 7000);
    return () => clearInterval(t);
  }, [still]);
  return (
    <div className="hero mt-3 sm:mt-5" data-paused={still ? '' : undefined}>
      {SLIDES.map((src, i) => (i === 0 || more) && <div key={src} aria-hidden="true" className="hero-photo" data-on={i === at ? '' : undefined}><Photo src={src} sizes="(min-width: 1280px) 1216px, 100vw" first={i === 0} /></div>)}
      <button type="button" onClick={() => setStill(!still)} className="absolute top-4 right-4 flex min-h-11 items-center gap-2 rounded-full border border-white/60 bg-[#16284c]/75 px-4 text-sm hover:bg-[#16284c] motion-reduce:hidden sm:top-5 sm:right-5"><svg viewBox="0 0 14 14" aria-hidden="true" className="size-3" fill="currentColor">{still ? <path d="M2 1v12l11-6z" /> : <path d="M2 1h3.500v12H2zM8.500 1H12v12H8.500z" />}</svg>{still ? 'Bật chuyển động' : 'Tạm dừng'}</button>
      {children}
    </div>
  );
}

const Title = ({ children, more }: { children: ReactNode; more?: [string, string] }) => <div className="mb-4 flex items-end justify-between gap-4"><h2 className="text-3xl sm:text-[2.4rem]">{children}</h2>{more && <Link href={more[1]} className="flex min-h-11 shrink-0 items-center font-bold text-sea underline-offset-4 hover:underline">{more[0]}</Link>}</div>;

export default function Page() {
  const router = useRouter();
  const trip = useTrip();
  const { catalogue, error } = useCatalogue();
  const [need, setNeed] = useState<string[]>([]);
  const [budget, setBudget] = useState('');
  const [tab, setTab] = useState(0);
  const occasions = useSearches(OCCASIONS.map((o) => o.q), catalogue);
  const sets = useSearches(SETS.map((s) => s.q), catalogue);
  const featured = useSearches([FEATURED[tab]!.q], catalogue)?.[0];
  const cheapest = useSearches(['sort=price'], catalogue)?.[0];
  const amenities = catalogue?.criteria.find((c) => c.key === 'amenities')?.options ?? [];
  // Chỉ nêu nơi đang có căn, ảnh lấy từ căn được đánh giá cao nhất ở đó
  const cities = catalogue ? citiesOf(catalogue) : [];
  const places = cities.filter((c) => c.count);
  const tiles = places.filter((p) => p.cover).slice(0, 7);
  // Mỗi dịp đi một căn khác nhau, để bốn ảnh không trùng
  const used = new Set<string>();
  const covers = OCCASIONS.map((o, i) => { const items = occasions?.[i]?.items.filter((h) => h.cover) ?? []; const home = items.find((h) => !used.has(h.id)) ?? items[0]; if (home) used.add(home.id); return home?.cover ?? o.photo; });

  function go() {
    const url = tripUrl(trip);
    const extra = new URLSearchParams([...need.map((v) => ['amenities', v]), ...(budget ? [['maxPrice', budget]] : [])]).toString();
    router.push(extra ? `${url}${url.includes('?') ? '&' : '?'}${extra}` : url);
  }
  return (
    <>
      <section aria-label="Tìm nhà cho chuyến đi">
        <Hero>
          <h1 lang="en" className="font-extrabold">Where Every Stay<br />Becomes a Story</h1>
          <p className="hero-script">Nơi mỗi kỳ nghỉ trở thành một câu chuyện</p>
          <p className="mt-4 max-w-[42ch] text-lg text-white/95 sm:mt-6 sm:max-w-none sm:whitespace-nowrap">Khám phá villa và homestay nguyên căn phù hợp với chuyến đi của bạn.</p>
        </Hero>
        <div className="hero-card">
          <TripFields trip={trip} set={setTrip} catalogue={catalogue} look="big" flow onSubmit={go}><button className="btn gap-2.5"><SearchIcon />Tìm nhà</button></TripFields>
          <div className="mt-4 grid gap-x-10 gap-y-3 border-t border-line pt-3.5 lg:grid-cols-[minmax(0,1fr)_19rem]">
            <div role="group" aria-label="Cần có"><span className="mb-1.5 block" aria-hidden="true">Cần có</span><div className="flex min-h-11 flex-wrap gap-2">{amenities.filter((o) => QUICK.includes(o.value)).map((o) => <button key={o.value} type="button" className="chip text-sm" aria-pressed={need.includes(o.value)} onClick={() => setNeed(need.includes(o.value) ? need.filter((v) => v !== o.value) : [...need, o.value])}>{o.label}</button>)}</div></div>
            <Budget value={budget} onChange={setBudget} />
          </div>
        </div>
        <ul className="mx-3 mt-7 grid gap-4 sm:grid-cols-3 md:mx-[5%]">{[['Biết rõ tiền cọc trước', 'Phần còn lại trả khi nhận phòng'], ['Lịch được giữ khi bạn cọc', 'Không ai đặt trùng ngày của bạn'], ['Đánh giá từ khách đã ở', 'Đơn hoàn thành mới viết được']].map(([a, b]) => <li key={a} className="border-l-3 border-turquoise pl-4"><b className="block">{a}</b><span className="text-sm text-mute">{b}</span></li>)}</ul>
      </section>
      <div className="mt-4"><ErrorNote text={error} /></div>

      <section className="mt-10 sm:mt-14">
        <Title>Bạn đi dịp gì?</Title>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 lg:gap-4.5">{OCCASIONS.map((o, i) => <li key={o.text}><Link href={`/tim?${o.q}`} className="occasion lift"><span className="overflow-hidden">{occasions || !catalogue ? <Photo src={covers[i]!} sizes="(min-width: 1024px) 24vw, (min-width: 640px) 45vw, 112px" /> : null}</span><span className="block px-4 py-3.5 sm:pb-5"><b className="block text-lg leading-snug sm:text-xl">{o.text}</b><span className="mt-1 block text-sm leading-snug text-white">{o.sub}</span></span></Link></li>)}</ul>
      </section>

      {tiles.length > 1 && <section className="mt-12 sm:mt-16">
        <Title>Điểm đến</Title>
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-(--cols) lg:gap-4.5" style={{ '--cols': `repeat(${Math.max(4, tiles.length)}, minmax(0, 1fr))` } as React.CSSProperties}>{tiles.map((p) => <li key={p.value} className="max-sm:last:odd:col-span-2"><Link href={`/tim?city=${encodeURIComponent(p.value)}`} className="group block rounded-[18px] transition-transform active:scale-[0.985]"><span className="relative block h-32 overflow-hidden rounded-[14px] sm:h-auto sm:aspect-4/3 sm:rounded-[18px]"><span className="absolute inset-0 transition-transform duration-500 group-hover:scale-105"><Photo src={p.cover ?? null} sizes="(min-width: 640px) 24vw, 50vw" /></span></span><span className="block px-1 pt-2.5"><b className="block text-xl transition-colors group-hover:text-sea">{p.label}</b><span className="block text-sm leading-snug text-mute">{p.count} căn{PLACES.some((x) => x.city === p.value) && `. ${p.text}`}</span></span></Link></li>)}</ul>
      </section>}

      <section className="mt-12 sm:mt-16">
        <Title more={['Xem tất cả', `/tim?${FEATURED[tab]!.q}`]}>Chỗ ở nổi bật</Title>
        <Tabs label="Nhóm căn" items={FEATURED.map((f) => f.text)} at={tab} onPick={setTab} panel="noi-bat" />
        <div id="noi-bat" role="tabpanel" aria-label={FEATURED[tab]!.text} className={`mt-4 ${HOME_GRID}`}>
          {!featured && !error && [1, 2, 3, 4].map((i) => <HomeCardWait key={i} />)}
          {featured?.items.slice(0, 8).map((item) => <HomeCard key={item.id} item={item} />)}
        </div>
      </section>

      {SETS.map((s, i) => { const r = sets?.[i]; return !!r?.items.length && (
        <section key={s.title} aria-label={s.title} className={`set rise ${i % 2 ? 'set-flip mt-5' : 'mt-14 sm:mt-18'}`} style={{ '--set': s.color, '--set-mark': s.mark } as React.CSSProperties}>
          <div className="set-photo"><Photo src={r.items[0]!.cover} alt={`Ảnh ${r.items[0]!.title}`} sizes="(min-width: 896px) 45vw, 100vw" /></div>
          <div className="min-w-0"><span className="inline-block rounded-full px-3.5 py-1 text-sm font-bold text-[#16284c]" style={{ background: s.mark }}>{r.total} căn</span><h2 className="mt-3">{s.title}</h2><p className="mt-2">{s.text}</p>
            <ul className="mt-3">{r.items.slice(0, 4).map((h) => <li key={h.id}><Link href={`/properties/${h.id}`} className="set-row group"><span className="min-w-0"><b className="block text-xl leading-snug underline-offset-4 group-hover:underline">{h.title}</b><span className="text-sm opacity-85">{h.city}, {h.maxGuests} khách</span></span><b>{money(h.nightlyPrice)}</b></Link></li>)}</ul>
            <Link href={`/tim?${s.q}`} className="mt-4 inline-flex min-h-11 items-center font-bold underline underline-offset-4">Xem cả {r.total} căn</Link>
          </div>
        </section>); })}

      <section id="cach-dat" className="mt-14 scroll-mt-4 sm:mt-20">
        <Title>Đặt nhà qua ba bước</Title>
        <ol className="grid gap-6 md:grid-cols-3">{STEPS.map(([name, text], i) => <li key={name} className="flex gap-4"><span aria-hidden="true" className="grid size-13 shrink-0 place-items-center rounded-full bg-turquoise text-xl font-bold text-night">{i + 1}</span><span><b className="block">{name}</b>{text}</span></li>)}</ol>
      </section>

      {cheapest?.items[0] && <section className="bleed shell mt-14 bg-abyss py-11 text-white sm:mt-20">
        <div><h2 className="text-3xl sm:text-[2.4rem]">Đang có trên web</h2>
          <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-5 lg:grid-cols-4">{([['Căn đang mở đặt', cheapest.total.toLocaleString('vi-VN')], ['Điểm đến', String(places.length)], ['Tiện ích để lọc', String(amenities.length)], ['Giá thấp nhất một đêm', money(cheapest.items[0].nightlyPrice)]] as const).map(([k, v]) => <div key={k} className="flex flex-col-reverse justify-end"><dd className="text-2xl font-bold whitespace-nowrap text-go sm:text-3xl">{v}</dd><dt className="text-sm text-mist">{k}</dt></div>)}</dl></div>
      </section>}

      <section id="cau-hoi" className="mt-14 grid scroll-mt-4 gap-x-12 gap-y-4 sm:mt-20 lg:grid-cols-[1fr_2fr]">
        <h2 className="text-3xl sm:text-[2.4rem]">Câu hỏi thường gặp</h2>
        <div>{FAQ.map(([q, a], i) => <details key={q} name="cau-hoi" open={i === 0} className="fold border-b border-line py-1.5"><summary>{q}</summary><p className="pb-3 pl-7">{a}</p></details>)}</div>
      </section>
    </>
  );
}
