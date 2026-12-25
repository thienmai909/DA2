'use client';
import { Select } from '@/components/select';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import Link from 'next/link';
import { Suspense, useRef } from 'react';
import { FilterDialog, useFilters } from '@/components/filters';
import { Photo } from '@/components/photo';
import { QuickFilters, TripBar } from '@/components/trip-bar';
import { ErrorNote, Rating } from '@/components/ui';
import { money, TYPE } from '@/lib/format';
import type { SearchItem, TraceStep } from '@/lib/types';

function Search() {
  const f = useFilters();
  const box = useRef<HTMLDialogElement>(null);
  const open = () => box.current?.showModal();
  const { result } = f;
  return (
    <MotionConfig reducedMotion="user" transition={{ type: 'spring', duration: 0.5, bounce: 0.15 }}>
      <div className="bleed shell z-20 pt-4 lg:sticky lg:top-17 lg:strip lg:pt-2 lg:pb-3"><TripBar f={f} open={open} /></div>
      <QuickFilters f={f} open={open} />
      <FilterDialog f={f} box={box} />

      <section className="pt-8" aria-busy={f.busy}>
        <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
          <h1 aria-live="polite">{f.error ? 'Chưa tìm được' : result ? `${result.total} căn cho hội bạn` : 'Đang tìm…'}</h1>
          {f.catalogue && <div className="flex items-center gap-2"><span aria-hidden="true" className="shrink-0 text-sm">Sắp xếp</span><Select className="w-52" field="chip w-full" label="Sắp xếp" hideLabel value={f.get('sort')} onChange={(v) => f.set('sort', v)} options={[{ value: '', label: 'Mặc định' }, ...f.catalogue.sorts]} /></div>}
        </div>
        <div className="mt-4 grid gap-3">
          <ErrorNote text={f.error} />
          {!f.error && result?.total === 0 && <p>Chưa có căn nào khớp. Hãy bớt tiện ích bắt buộc, tăng ngân sách hoặc đổi ngày.</p>}
          {!f.error && result?.relaxed && <p className="rounded-2xl bg-coral-soft px-4 py-3">Không căn nào đạt hết khuyến nghị cho nhóm của bạn. Dưới đây là các căn vẫn đúng bộ lọc bạn chọn, kèm điểm chưa đạt.</p>}
          {!f.error && !!result?.inference?.trace.length && <Trace steps={result.inference.trace} />}
        </div>
        {!f.error && <ol className="steps mt-6 grid gap-5 sm:grid-cols-2 lg:gap-6 lg:grid-cols-3">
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
  // Chỉ nêu thứ căn nhà không có, bỏ các ý như "Khách đã ở đánh giá tốt" vì nói ngược lại nghe vô lý
  const lacks = item.missing.filter((r) => r.text.startsWith('Có ')).map((r) => r.text.slice(3).toLowerCase());
  return (
    <article className="lift rise frame group relative h-full rounded-[28px] bg-card p-3">
      <span className="relative block h-60 overflow-hidden rounded-[20px]"><span className="settle absolute inset-0"><Photo src={item.cover} alt={`Ảnh ${item.title}`} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" first={first} /></span>{item.sponsored && <span className="absolute top-3 left-3 rounded-full bg-card px-3 py-1 text-sm font-semibold text-ink shadow-mid">Tài trợ</span>}</span>
      {item.score !== null && <Ring score={item.score} />}
      <div className="px-2 pt-3 pb-3">
      <h2 className={item.score !== null ? 'pr-18' : ''}><Link href={`/properties/${item.id}?${keep}`} className="transition-colors group-hover:text-sea after:absolute after:inset-0">{item.title}</Link></h2>
      <p className="text-mute">{TYPE[item.type]}, {item.city}{item.distanceKm !== null && `, cách ${item.distanceKm.toLocaleString('vi-VN')} km`}</p>
      <p>{item.bedrooms}&nbsp;phòng&nbsp;ngủ, tối&nbsp;đa&nbsp;{item.maxGuests}&nbsp;khách, {item.areaM2.toLocaleString('vi-VN')}&nbsp;m²</p>
      <Rating avg={item.ratingAvg} count={item.ratingCount} />
      {item.reasons.length > 0 && <ul className="mt-2 text-sm">{item.reasons.slice(0, 3).map((r) => <li key={r.text} className="flex gap-1.5"><span aria-hidden="true" className="font-bold text-sea">✓</span><span>{r.text}{r.points !== undefined && <span className="text-mute">{"\u00a0"}+{r.points}</span>}</span></li>)}</ul>}
      {item.failed.length > 0 && <p className="mt-1 text-sm text-coral-ink">Chưa đạt: {item.failed.join(', ')}</p>}
      {lacks.length > 0 && <p className="mt-1 text-sm text-mute">Chưa có: {lacks.slice(0, 2).join('; ')}</p>}
      <p className="mt-2"><b className="text-xl">{money(item.nightlyPrice)}</b> mỗi đêm{item.total !== null && <span className="block text-sm text-mute">Cả kỳ nghỉ: {money(item.total)}</span>}</p>
      </div>
    </article>
  );
}

function Ring({ score }: { score: number }) {
  return (
    <span className="absolute top-[13.6rem] right-6 grid size-18 place-items-center rounded-full bg-card shadow-mid">
      <svg viewBox="0 0 64 64" className="absolute inset-0 -rotate-90" aria-hidden="true"><circle cx="32" cy="32" r="27" fill="none" className="stroke-pale" strokeWidth="6" /><motion.circle cx="32" cy="32" r="27" fill="none" className="stroke-sea" strokeWidth="6" strokeLinecap="round" initial={false} animate={{ pathLength: score / 100 }} transition={{ duration: 0.3, ease: 'easeOut' }} /></svg>
      <b className="text-sm"><span className="sr-only">Phù hợp </span>{score}%</b>
    </span>
  );
}

/** Vết suy diễn của hệ luật. API chỉ gửi phần này cho tài khoản quản trị. */
function Trace({ steps }: { steps: TraceStep[] }) {
  return (
    <details className="rounded-2xl bg-pale/60 px-5 py-3 shadow-[inset_0_2px_6px_rgb(0_74_82/0.12)]">
      <summary className="py-1 font-semibold">Chỉ quản trị viên thấy: {steps.length} luật đã dùng</summary>
      <ol className="mt-3 mb-2 grid gap-3 text-sm">
        {steps.map((t) => <li key={t.step} className="border-l-4 border-turquoise pl-3"><b>{t.rule}: {t.name}</b><br /><span className="text-mute">Vì {t.matched.join(' và ')}</span>{t.effects.length > 0 && <><br />Nên {t.effects.join('; ')}</>}</li>)}
      </ol>
    </details>
  );
}

export default function Page() { return <Suspense><Search /></Suspense>; }
