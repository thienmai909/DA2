'use client';
import Link from 'next/link';
import { Suspense } from 'react';
import { Sentence } from '@/components/mau/sentence';
import { detailHref, NavLinks, Photo, useFilters } from '@/components/mau/shared';
import { money } from '@/lib/format';
import { PHOTO } from '@/lib/photos';

const PLACES = [['Đà Lạt', PHOTO.forest, 'Rừng thông, sương sớm'], ['Vũng Tàu', PHOTO.beach, 'Biển gần, đi trong ngày'], ['Sa Pa', PHOTO.lake, 'Núi cao, trời lạnh']] as const;

function Home() {
  const f = useFilters();
  const best = f.result?.items[0];
  return (
    <main>
      <section className="relative flex min-h-[92dvh] flex-col text-white">
        <Photo src={PHOTO.forest} sizes="100vw" priority />
        <div className="absolute inset-0 bg-[linear-gradient(100deg,rgb(15_28_14/.86),rgb(15_28_14/.45)_65%,rgb(15_28_14/.2))]" />
        <header className="relative flex items-center justify-between px-5 py-4 sm:px-10"><Link href="/mau/thien-nhien" className="text-2xl font-bold [font-family:var(--display)]">Nguyên Căn</Link><NavLinks className="px-2 py-2 hover:underline" /></header>
        <div className="relative my-auto grid gap-8 px-5 py-10 sm:px-10">
          <h1 className="sr-only">Tìm nhà nguyên căn</h1>
          <Sentence f={f} className="max-w-[20ch] text-[clamp(2.1rem,5.6vw,4.6rem)] leading-[1.22] font-medium [font-family:var(--display)]" />
          <div className="flex min-h-16 flex-wrap items-center gap-x-6 gap-y-3">
            <Link href={`/mau/thien-nhien/tim?${f.raw}`} className="mau-primary inline-flex items-center text-xl">Xem {f.result ? `${f.result.total} căn` : 'các căn'}</Link>
            <p aria-live="polite" className={`max-w-md text-xl transition-opacity duration-150 ${f.busy ? 'opacity-60' : ''}`}>
              {f.error || (best ? <>{best.score !== null ? `Hợp nhất là ` : 'Thử xem '}<Link className="font-bold underline underline-offset-4" href={detailHref(best, f.raw)}>{best.title}</Link>{best.score !== null && `, đạt ${best.score}%`}</> : f.result ? 'Chưa có căn nào khớp, thử đổi một chỗ trong câu.' : 'Đang tìm…')}
            </p>
          </div>
        </div>
      </section>
      <section className="px-5 py-16 sm:px-10">
        <h2 className="text-4xl font-bold">Đi đâu cũng có nhà</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-[1.5fr_1fr_1fr]">
          {PLACES.map(([city, src, text]) => <Link key={city} href={`/mau/thien-nhien/tim?city=${encodeURIComponent(city)}`} className="group"><span className="relative block h-80 overflow-hidden rounded-[12px_64px_12px_12px]"><Photo src={src} sizes="(min-width: 768px) 45vw, 100vw" /></span><span className="mt-3 block text-2xl font-bold group-hover:underline [font-family:var(--display)]">{city}</span><span className="text-(--mute)">{text}</span></Link>)}
        </div>
      </section>
      <section className="grid gap-10 bg-[#2f4a2e] px-5 py-16 text-[#eef4ea] sm:px-10 lg:grid-cols-2">
        <div><h2 className="text-4xl font-bold">Vì sao căn này hợp với bạn</h2><p className="mt-4 max-w-prose text-xl">Chúng tôi đọc câu bạn vừa điền, suy ra điều nhóm bạn cần rồi chấm điểm từng căn. Mọi điểm số đều có lý do đi kèm.</p></div>
        {best && <div><p className="text-2xl font-bold [font-family:var(--display)]">{best.title}</p><p>{money(best.nightlyPrice)} mỗi đêm</p><ul className="mt-4 grid gap-2 text-xl">{best.reasons.length ? best.reasons.slice(0, 4).map((r) => <li key={r.source + r.text} className="flex justify-between gap-4 border-b border-white/20 pb-2"><span>{r.text}</span><b>+{r.points}</b></li>) : <li>Điền câu ở đầu trang để thấy lý do.</li>}</ul></div>}
      </section>
    </main>
  );
}
export default function Page() { return <Suspense><Home /></Suspense>; }
