'use client';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import Link from 'next/link';
import { Suspense, useRef } from 'react';
import { FilterDialog, useFilters } from '@/components/filters';
import { Photo } from '@/components/photo';
import { ErrorNote, Rating } from '@/components/ui';
import { date, money, TYPE } from '@/lib/format';
import type { SearchItem, SearchResult } from '@/lib/types';

/** Tiện ích hay dùng, hiện sẵn ngoài hộp bộ lọc */
const QUICK = ['pool', 'bbq', 'karaoke', 'kids_area', 'sea_view'];

function Search() {
  const f = useFilters();
  const box = useRef<HTMLDialogElement>(null);
  const open = () => box.current?.showModal();
  const { result } = f;
  const criterion = (key: string) => f.catalogue?.criteria.find((c) => c.key === key);
  const guests = Number(f.get('guests')) || 0;
  const single = (key: string) => criterion(key)?.options?.map((o) => <button key={o.value} className="chip" aria-pressed={f.get(key) === o.value} onClick={() => f.set(key, f.get(key) === o.value ? '' : o.value)}>{o.label}</button>);
  const active = [...new URLSearchParams(f.raw)].filter(([k, v]) => v && !['page', 'sort', 'checkOut'].includes(k)).length;
  const row = 'max-sm:-mx-4 flex items-center gap-2 overflow-x-auto px-4 pt-1 pb-3 sm:pb-1 [scrollbar-width:none] sm:flex-wrap sm:px-0';
  const line = <span className="h-6 w-px shrink-0 bg-cadet" />;
  return (
    <MotionConfig reducedMotion="user" transition={{ type: 'spring', duration: 0.5, bounce: 0.15 }}>
      <div className="bleed shell z-20 pt-3 sm:sticky sm:top-0 sm:bg-[#eef9f9]/85 sm:py-3 sm:backdrop-blur-md">
        <div className={row} role="group" aria-label="Chuyến đi">
            <button className="btn shrink-0" disabled={!f.catalogue} onClick={open}>Bộ lọc{active > 0 && ` (${active})`}</button>
            <button className="chip" disabled={!f.catalogue} onClick={open}>{f.get('checkIn') && f.get('checkOut') ? `${date(f.get('checkIn'))} đến ${date(f.get('checkOut'))}` : 'Chọn ngày'}</button>
            <span className="inline-flex min-h-11 shrink-0 items-center rounded-full bg-turquoise font-semibold shadow-low"><button className="size-11 text-xl disabled:opacity-40" aria-label="Bớt một khách" disabled={!guests} onClick={() => f.set('guests', guests > 1 ? String(guests - 1) : '')}>−</button><span aria-live="polite" className="min-w-16 text-center">{guests ? `${guests} khách` : 'Số khách'}</span><button className="size-11 text-xl disabled:opacity-40" aria-label="Thêm một khách" disabled={guests >= (criterion('guests')?.max ?? 60)} onClick={() => f.set('guests', String(guests + 1))}>+</button></span>
            {single('city')}
        </div>
      </div>
      <div className={row} role="group" aria-label="Đi cùng ai, mục đích và tiện ích">
            {single('groupType')}{line}{single('purpose')}{line}
            {criterion('amenities')?.options?.filter((o) => QUICK.includes(o.value)).map((o) => <button key={o.value} className="chip" aria-pressed={f.all('amenities').includes(o.value)} onClick={() => f.toggle('amenities', o.value)}>{o.label}</button>)}
      </div>
      <FilterDialog f={f} box={box} />

      <section className="pt-8" aria-busy={f.busy}>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <h1 aria-live="polite">{f.error ? 'Chưa tìm được' : result ? `${result.total} căn cho hội bạn` : 'Đang tìm…'}</h1>
          {f.catalogue && <label className="flex items-center gap-2"><span className="shrink-0 text-sm">Sắp xếp</span><select className="field w-auto!" value={f.get('sort')} onChange={(e) => f.set('sort', e.target.value)}>{!f.get('sort') && <option value="">Mặc định</option>}{f.catalogue.sorts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>}
        </div>
        <div className="mt-4 grid gap-3">
          <ErrorNote text={f.error} />
          {!f.error && result?.total === 0 && <p>Chưa có căn nào khớp. Hãy bớt tiện ích bắt buộc, tăng ngân sách hoặc đổi ngày.</p>}
          {!f.error && result?.relaxed && <p className="rounded-2xl bg-coral-soft px-4 py-3">Không căn nào đạt hết khuyến nghị cho nhóm của bạn. Dưới đây là các căn vẫn đúng bộ lọc bạn chọn, kèm điểm chưa đạt.</p>}
          {!f.error && !!result?.inference.trace.length && <Trace result={result} />}
        </div>
        {!f.error && <ol className="mt-6 grid gap-5 sm:grid-cols-2 lg:gap-6 lg:grid-cols-3">
          {!result && [1, 2, 3].map((i) => <li key={i} className="wait h-96" />)}
          <AnimatePresence mode="popLayout" initial={false}>
            {result?.items.map((item, i) => (
              <motion.li key={item.id} layout initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.97 }} >
                <Card item={item} raw={f.raw} first={i < 3} />
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>}
        {!f.error && result && result.total > result.pageSize && <nav aria-label="Trang kết quả" className="mt-10 flex items-center justify-center gap-3">
          <button className="btn-quiet" disabled={result.page <= 1} onClick={() => f.page(result.page - 1)}>Trang trước</button>
          <span>Trang {result.page}/{Math.ceil(result.total / result.pageSize)}</span>
          <button className="btn-quiet" disabled={result.page * result.pageSize >= result.total} onClick={() => f.page(result.page + 1)}>Trang sau</button>
        </nav>}
      </section>
    </MotionConfig>
  );
}

function Card({ item, raw, first }: { item: SearchItem; raw: string; first: boolean }) {
  const keep = new URLSearchParams([...new URLSearchParams(raw)].filter(([k]) => ['checkIn', 'checkOut', 'guests'].includes(k)));
  return (
    <article className="lift group relative h-full rounded-[28px] bg-white p-3">
      <span className="relative block h-60 overflow-hidden rounded-[20px]"><Photo src={item.cover} alt={`Ảnh ${item.title}`} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" first={first} /></span>
      {item.score !== null && <Ring score={item.score} />}
      <div className="px-2 pt-3 pb-3">
      <h2 className={item.score !== null ? 'pr-18' : ''}><Link href={`/properties/${item.id}?${keep}`} className="hover:underline after:absolute after:inset-0">{item.title}</Link></h2>
      <p className="text-mute">{TYPE[item.type]}, {item.city}{item.distanceKm !== null && `, cách ${item.distanceKm.toLocaleString('vi-VN')} km`}</p>
      <p>{item.bedrooms} phòng ngủ, tối đa {item.maxGuests} khách, {item.areaM2} m²</p>
      <Rating avg={item.ratingAvg} count={item.ratingCount} />
      {item.reasons.length > 0 && <ul className="mt-2 text-sm">{item.reasons.slice(0, 3).map((r) => <li key={r.source + r.text}><span aria-hidden="true" className="font-bold text-sea">✓</span> {r.text}{"\u00a0"}<span className="text-mute">+{r.points}</span></li>)}</ul>}
      {item.failed.length > 0 && <p className="mt-1 text-sm text-coral-ink">Chưa đạt: {item.failed.join(', ')}</p>}
      {item.missing.length > 0 && <p className="mt-1 text-sm text-mute">Chưa có: {item.missing.slice(0, 2).map((r) => r.text.replace(/^Có /, '').toLowerCase()).join('; ')}</p>}
      <p className="mt-2"><b className="text-xl">{money(item.nightlyPrice)}</b> mỗi đêm{item.total !== null && <span className="block text-sm text-mute">Cả kỳ nghỉ: {money(item.total)}</span>}</p>
      </div>
    </article>
  );
}

function Ring({ score }: { score: number }) {
  return (
    <span className="absolute top-[13.6rem] right-6 grid size-18 place-items-center rounded-full bg-white shadow-mid">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="none" className="stroke-pale" strokeWidth="6" /><motion.circle cx="32" cy="32" r="27" fill="none" className="stroke-sea" strokeWidth="6" strokeLinecap="round" initial={false} animate={{ pathLength: score / 100 }} transition={{ duration: 0.3, ease: 'easeOut' }} /></svg>
      <b className="text-sm"><span className="sr-only">Phù hợp </span>{score}%</b>
    </span>
  );
}

function Trace({ result }: { result: SearchResult }) {
  return (
    <details className="rounded-2xl bg-pale/60 px-5 py-3 shadow-[inset_0_2px_6px_rgb(0_74_82/0.12)]">
      <summary className="py-1 font-semibold">Vì sao xếp hạng như vậy ({result.inference.trace.length} luật được dùng)</summary>
      <ol className="mt-3 mb-2 grid gap-3 text-sm">
        {result.inference.trace.map((t) => <li key={t.step} className="border-l-4 border-turquoise pl-3"><b>{t.rule}: {t.name}</b><br /><span className="text-mute">Vì {t.matched.join(' và ')}</span>{t.effects.length > 0 && <><br />Nên {t.effects.join('; ')}</>}</li>)}
      </ol>
    </details>
  );
}

export default function Page() { return <Suspense><Search /></Suspense>; }
