'use client';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Suspense, useState } from 'react';
import { Chosen, countPicked, FilterPanel, type Filters, useFilters } from '@/components/filters';
import { Photo } from '@/components/photo';
import { Drawer } from '@/components/popup';
import { Select } from '@/components/select';
import { TripBar } from '@/components/trip-bar';
import { ErrorNote, Pages, Star } from '@/components/ui';
import { MAX_COMPARE, setCompare, toggleCompare, useCompare } from '@/lib/compare';
import { money, TYPE } from '@/lib/format';
import type { SearchItem, TraceStep } from '@/lib/types';

const HomesMap = dynamic(() => import('@/components/homes-map').then((m) => m.HomesMap), { ssr: false, loading: () => <div className="wait mt-4 h-[70dvh] rounded-[18px]!" /> });

function Search() {
  const f = useFilters();
  const [open, setOpen] = useState(false);
  const { result } = f;
  const city = f.get('city');
  const extra = countPicked(f);
  const map = f.get('xem') === 'ban-do';
  return (
    <MotionConfig reducedMotion="user" transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}>
      <div className="bleed shell z-20 bg-(--color-band) py-3 lg:sticky lg:top-17.5"><TripBar f={f} /></div>
      <div className="mt-5 grid items-start gap-6 sm:mt-7 lg:grid-cols-[17.25rem_minmax(0,1fr)]">
        <aside aria-label="Bộ lọc" className="panel max-lg:hidden">
          <h2 className="mb-3 text-2xl!">Lọc kỹ hơn</h2>
          {f.catalogue ? <FilterPanel f={f} /> : !f.error && <div className="wait h-120" />}
        </aside>
        <section aria-busy={f.busy} className="min-w-0">
          <div className="flex items-start justify-between gap-3"><h1 aria-live="polite" className="min-w-0 text-[1.9rem]! sm:text-4xl!">{f.error ? 'Chưa tìm được' : result ? `${city ? `${city}: ` : ''}${result.total} căn ${extra || f.get('guests') ? 'phù hợp' : 'đang mở đặt'}` : 'Đang tìm…'}</h1>
            <button type="button" onClick={() => f.set('xem', map ? '' : 'ban-do')} className="btn-quiet shrink-0 gap-2">{map ? <svg viewBox="0 0 20 20" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M7 5h10M7 10h10M7 15h10M3 5h.01M3 10h.01M3 15h.01" /></svg> : <svg viewBox="0 0 20 20" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M10 18s6-5.300 6-10A6 6 0 0 0 4 8c0 4.700 6 10 6 10Z" /><circle cx="10" cy="8" r="2.200" /></svg>}{map ? 'Danh sách' : 'Bản đồ'}</button></div>
          <div className={`mt-4 flex items-center gap-2 sm:justify-between ${map ? 'lg:hidden' : ''}`}>
            <button type="button" aria-haspopup="dialog" disabled={!f.catalogue} onClick={() => setOpen(true)} className="btn-quiet shrink-0 gap-2 font-bold! lg:hidden"><svg viewBox="0 0 20 20" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M2 6h8M15 6h3M2 14h3M10 14h8" /><circle cx="12.5" cy="6" r="2.3" /><circle cx="7.5" cy="14" r="2.3" /></svg>Bộ lọc{extra > 0 && ` (${extra})`}</button>
            {f.catalogue && !map && <Sorts f={f} />}
          </div>
          <div className="mt-3 grid gap-3">
            <Chosen f={f} />
            <ErrorNote text={f.error} />
            {!f.error && result?.relaxed && <p className="rounded-xl bg-coral-soft px-4 py-3">Không căn nào đạt hết khuyến nghị cho nhóm của bạn. Dưới đây là các căn vẫn đúng bộ lọc bạn chọn, kèm điểm chưa đạt.</p>}
            {!f.error && !!result?.inference?.trace.length && <Trace steps={result.inference.trace} />}
            {!f.error && !map && result?.total === 0 && <div className="panel grid justify-items-start gap-3"><h2 className="text-2xl!">Chưa có căn nào khớp</h2><p>Hãy bớt tiện ích bắt buộc, tăng ngân sách hoặc đổi ngày ở.</p>{extra > 0 && <button type="button" className="btn" onClick={f.clear}>Xóa hết bộ lọc</button>}</div>}
          </div>
          {map && !f.error && f.catalogue && <HomesMap f={f} pins={result?.pins} query={keep(f.raw)} />}
          {!map && !f.error && <ol className="mt-4 grid gap-4">
            {!result && [1, 2, 3].map((i) => <li key={i} className="wait h-96 rounded-[18px]! md:h-64" />)}
            <AnimatePresence mode="popLayout" initial={false}>
              {result?.items.map((item, i) => <motion.li key={item.id} layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}><Card item={item} f={f} first={i < 2} /></motion.li>)}
            </AnimatePresence>
          </ol>}
          {!map && !f.error && result && <Pages page={result.page} total={result.total} size={result.pageSize} go={f.page} />}
        </section>
      </div>
      <Drawer open={open} title="Bộ lọc" onClose={() => setOpen(false)}>
        <div className="px-5 pb-4"><FilterPanel f={f} /></div>
        <div className="sticky bottom-0 flex gap-3 border-t border-line bg-card p-4"><button type="button" className="btn-go flex-1" onClick={() => setOpen(false)}>{f.busy || !result ? 'Đang tìm…' : result.total ? `Xem ${result.total} căn` : 'Chưa có căn khớp'}</button><button type="button" className="btn-quiet" disabled={!extra} onClick={f.clear}>Xóa hết</button></div>
      </Drawer>
      <Tray query={keep(f.raw)} />
    </MotionConfig>
  );
}

/** Sắp xếp: dãy nút liền nhau trên máy tính, ô xổ xuống trên điện thoại */
function Sorts({ f }: { f: Filters }) {
  const now = f.get('sort') === 'distance' && !f.get('place') ? '' : f.get('sort');
  // Xếp theo khoảng cách chỉ có nghĩa khi đã chọn nơi để đo
  const options = f.catalogue!.sorts.filter((o) => o.value !== 'distance' || f.get('place'));
  return (
    <>
      <div role="group" aria-label="Sắp xếp" className="hidden overflow-hidden rounded-xl border border-line bg-card md:flex">{options.map((o, i) => { const on = now ? now === o.value : i === 0; return <button key={o.value} type="button" aria-pressed={on} onClick={() => f.set('sort', i ? o.value : '')} className="min-h-11 px-4 text-sm not-first:border-l not-first:border-line hover:bg-foam focus-visible:outline-offset-[-3px] aria-pressed:bg-pale aria-pressed:font-bold">{o.label}</button>; })}</div>
      <Select className="min-w-0 flex-1 md:hidden" label="Sắp xếp" hideLabel value={now || options[0]?.value} onChange={(v) => f.set('sort', v === options[0]?.value ? '' : v)} options={options} />
    </>
  );
}

const keep = (raw: string) => new URLSearchParams([...new URLSearchParams(raw)].filter(([k]) => ['checkIn', 'checkOut', 'guests'].includes(k))).toString();
const fit = (score: number) => (score >= 85 ? 'Rất phù hợp' : score >= 60 ? 'Khá phù hợp' : 'Phù hợp một phần');
const number = (n: number) => n.toLocaleString('vi-VN');

function Card({ item, f, first }: { item: SearchItem; f: Filters; first: boolean }) {
  const compared = useCompare();
  const on = compared.some((x) => x.id === item.id);
  const full = !on && compared.length >= MAX_COMPARE;
  const query = keep(f.raw);
  const href = `/properties/${item.id}${query ? `?${query}` : ''}`;
  const guests = Number(f.get('guests'));
  // Chỉ nêu thứ căn nhà không có, bỏ các ý như "Khách đã ở đánh giá tốt" vì nói ngược lại nghe vô lý
  const lacks = item.missing.filter((r) => r.text.startsWith('Có ')).map((r) => r.text.slice(3).toLowerCase());
  const tags = item.reasons.length ? item.reasons.slice(0, 3).map((r) => r.text) : item.amenities.slice(0, 4).map((a) => a.name);
  return (
    <article className="result">
      <Link href={href} tabIndex={-1} aria-hidden="true" className="result-photo block"><Photo src={item.cover} sizes="(min-width: 768px) 232px, 100vw" first={first} />{item.sponsored && <span className="absolute top-3 left-3 rounded-lg bg-card px-3 py-1 text-sm font-bold text-ink">Tài trợ</span>}</Link>
      <div className="min-w-0 p-4 md:p-5">
        <h2 className="name"><Link href={href} className="transition-colors hover:text-sea">{item.title}</Link></h2>
        <p className="mt-0.5 text-mute">{TYPE[item.type]}, {item.city}{item.distanceKm !== null && `, cách ${number(item.distanceKm)} km`}{item.ratingCount > 0 && <span className="whitespace-nowrap">, <Star /> {item.ratingAvg.toLocaleString('vi-VN', { minimumFractionDigits: 1 })} ({item.ratingCount})</span>}</p>
        <p className="mt-1">{item.maxGuests}&nbsp;khách, {item.bedrooms}&nbsp;phòng&nbsp;ngủ, {item.beds}&nbsp;giường, {item.areaM2 === null ? 'chưa rõ diện tích' : <>{number(item.areaM2)}&nbsp;m²</>}</p>
        <ul className="mt-3 flex flex-wrap gap-2">{tags.map((t) => <li key={t} className="rounded-lg bg-pale px-3 py-1 text-sm">{t}</li>)}</ul>
        {item.failed.length > 0 && <p className="mt-2 text-coral-ink">Chưa đạt: {item.failed.join(', ')}</p>}
        {item.score !== null && (item.reasons.length > 0 || lacks.length > 0) && <details className="fold mt-1"><summary className="w-fit text-sea">Vì sao {item.score}%?</summary><ul className="grid gap-1 pb-1 pl-7">{item.reasons.map((r) => <li key={r.text}>{r.text}{r.points !== undefined && <span className="text-mute"> +{r.points}</span>}</li>)}{lacks.map((t) => <li key={t} className="text-mute">Chưa có {t}</li>)}</ul></details>}
      </div>
      <div className="result-side">
        {item.score !== null && <p className="flex items-center gap-2.5 md:justify-end"><b className="order-1 rounded-xl rounded-bl-none bg-[#8db9f0] px-2.5 py-1 text-xl text-[#26304f] md:order-2">{item.score}%</b><span className="order-2 text-sm leading-tight md:order-1">{fit(item.score)}</span></p>}
        <p><b className="text-[1.6rem] leading-tight whitespace-nowrap">{money(item.nightlyPrice)}</b> <span className="whitespace-nowrap text-mute">/ đêm</span>
          {item.total !== null ? <span className="block text-sm text-mute">Cả kỳ nghỉ {money(item.total)}</span> : guests > 1 && <span className="block text-sm text-mute">Khoảng {money(Math.ceil(item.nightlyPrice / guests / 1000) * 1000)} mỗi người</span>}</p>
        <div className="flex items-center gap-4 md:w-full md:flex-col md:items-end md:gap-1"><Link href={href} className="btn flex-1 bg-[#8db9f0]! text-[#26304f]! hover:bg-[#a6c9f5]! md:w-full">Xem căn này</Link>
        <label className={`opt ${full ? 'opacity-70' : ''}`}><input type="checkbox" checked={on} disabled={full} onChange={() => toggleCompare(item)} />{full ? `Đã đủ ${MAX_COMPARE} căn` : 'So sánh'}</label></div>
      </div>
    </article>
  );
}

/** Khay so sánh nổi ở đáy, hiện khi đã chọn ít nhất một căn */
function Tray({ query }: { query: string }) {
  const list = useCompare();
  return (
    <AnimatePresence>
      {list.length > 0 && <motion.div data-compare-bar="" role="region" aria-label="Các căn đang so sánh" initial={{ y: '120%' }} animate={{ y: 0 }} exit={{ y: '120%' }} className="fixed inset-x-3 bottom-3 z-20 mx-auto flex max-w-3xl items-center gap-3 rounded-2xl bg-[#16284c] p-3 pl-5 text-white shadow-high mb-[env(safe-area-inset-bottom)]">
        <p className="min-w-0 flex-1"><b className="block">Đã chọn {list.length} trên {MAX_COMPARE} căn</b><span className="block truncate text-sm text-mist">{list.map((x) => x.title).join(', ')}</span></p>
        <button type="button" onClick={() => setCompare([])} className="min-h-11 rounded-lg px-2 underline underline-offset-4">Bỏ hết</button>
        <Link href={`/so-sanh${query ? `?${query}` : ''}`} className="btn-go">So sánh</Link>
      </motion.div>}
    </AnimatePresence>
  );
}

/** Vết suy diễn của hệ luật. API chỉ gửi phần này cho tài khoản quản trị. */
function Trace({ steps }: { steps: TraceStep[] }) {
  return (
    <details className="fold rounded-xl border border-line bg-card px-4">
      <summary>Chỉ quản trị viên thấy: {steps.length} luật đã dùng</summary>
      <ol className="mb-4 grid gap-3">{steps.map((t) => <li key={t.step} className="border-l-4 border-turquoise pl-3"><b>{t.rule}: {t.name}</b><br /><span className="text-mute">Vì {t.matched.join(' và ')}</span>{t.effects.length > 0 && <><br />Nên {t.effects.join('; ')}</>}</li>)}</ol>
    </details>
  );
}

export default function Page() { return <Suspense><Search /></Suspense>; }
