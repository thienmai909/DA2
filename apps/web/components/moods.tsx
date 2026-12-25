'use client';
import { motion } from 'motion/react';
import Link from 'next/link';
import { type KeyboardEvent, useEffect, useRef, useState } from 'react';
import { money } from '@/lib/format';
import { PHOTO } from '@/lib/photo';
import { recall, runSearch } from '@/lib/search';
import type { Catalogue, Reason, SearchResult } from '@/lib/types';
import { Photo } from './photo';

const MOODS = [
  { text: 'Quẩy', sub: 'Karaoke, BBQ, đủ chỗ cho 12 người', q: 'groupType=friends&purpose=party&guests=12&amenities=karaoke&amenities=bbq', photo: PHOTO.party },
  { text: 'Cả nhà', sub: 'Có phòng ngủ tầng trệt cho ông bà', q: 'groupType=family&guests=8&children=2&elderly=2&amenities=ground_floor_room', photo: PHOTO.family },
  { text: 'Hai đứa', sub: 'Homestay nghỉ dưỡng cho hai người', q: 'groupType=couple&purpose=relax&guests=2&propertyType=HOMESTAY', photo: PHOTO.couple },
  { text: 'Deadline', sub: 'Có wifi và bàn làm việc', q: 'purpose=work&guests=4&amenities=wifi&amenities=workspace', photo: PHOTO.work },
];
/** Xếp hạng thật, không xen quảng cáo */
const keyOf = (q: string) => `${q}&ads=0`;

/** Hai lý do dễ hình dung nhất: thứ căn nhà có, bỏ các ý chung chung như số phòng hay điểm đánh giá. */
const why = (reasons: Reason[]) => { const has = reasons.filter((r) => r.text.startsWith('Có ')); return (has.length ? has : reasons).slice(0, 2).map((r) => r.text); };

/** Một ảnh lớn của căn hợp nhất và bốn tâm trạng để chuyển. Ảnh là ảnh của căn thật, nên khi có dữ liệu thật thì tự đúng theo. */
export function Moods({ catalogue }: { catalogue: Catalogue | null }) {
  const [found, setFound] = useState<(SearchResult | null)[] | null>(() => { const r = MOODS.map((m) => recall(keyOf(m.q))); return r.every(Boolean) ? r : null; });
  const [at, setAt] = useState(0);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!catalogue) return;
    let live = true;
    // Tìm lỗi thì vẫn chuyển được tâm trạng, chỉ không có căn gợi ý
    Promise.all(MOODS.map((m) => runSearch(keyOf(m.q), catalogue).catch(() => null))).then((r) => { if (live) setFound(r); });
    return () => { live = false; };
  }, [catalogue]);
  // Mỗi tâm trạng một căn khác nhau: căn hợp nhất đã hiện ở tâm trạng trước thì lấy căn kế tiếp
  const used = new Set<string>();
  const homes = MOODS.map((_, i) => { const items = found?.[i]?.items.filter((h) => h.cover) ?? []; const home = items.find((h) => !used.has(h.id)) ?? items[0]; if (home) used.add(home.id); return home; });

  function choose(i: number, focus?: boolean) {
    setAt(i);
    const tab = list.current?.children[i] as HTMLElement | undefined;
    if (focus) tab?.focus({ preventScroll: true });
    // Chỉ cuộn hàng tâm trạng, không đụng tới trang
    if (tab && list.current) list.current.scrollTo({ left: tab.offsetLeft - (list.current.clientWidth - tab.offsetWidth) / 2, behavior: 'smooth' });
  }
  function key(e: KeyboardEvent) {
    const n = MOODS.length, to = { ArrowDown: (at + 1) % n, ArrowRight: (at + 1) % n, ArrowUp: (at + n - 1) % n, ArrowLeft: (at + n - 1) % n, Home: 0, End: n - 1 }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    choose(to, true);
  }
  const now = MOODS[at]!;
  const total = found?.[at]?.total ?? 0;
  return (
    <div className="moods mt-6">
      <div className="mood-side min-w-0">
        <div ref={list} role="tablist" aria-label="Tâm trạng" onKeyDown={key} className="mood-list relative">
          {MOODS.map((m, i) => (
            <button key={m.text} id={`tam-trang-${i}`} type="button" role="tab" aria-selected={i === at} aria-controls="tam-trang" tabIndex={i === at ? 0 : -1} onClick={() => choose(i)} className="mood">
              {i === at && <motion.span layoutId="tam-trang-dang-chon" className="mood-on" transition={{ type: 'spring', duration: 0.45, bounce: 0.14 }} />}
              <span className="mood-name">{m.text}</span>
              <span className="mood-count">{found && (found[i]?.total ? `${found[i].total} căn` : 'Chưa có')}</span>
              <span className="mood-sub">{m.sub}</span>
            </button>
          ))}
        </div>
        <Link href={total ? `/tim?${now.q}` : '/tim'} className="btn w-full max-lg:hidden">{total ? `Xem cả ${total} căn` : 'Xem mọi căn'}</Link>
      </div>
      <div id="tam-trang" role="tabpanel" aria-labelledby={`tam-trang-${at}`} className="mood-stage">
        {!found && <span className="wait absolute inset-0 rounded-none!" />}
        {/* Bốn ảnh cùng nằm sẵn nên chuyển qua lại không bị trống ảnh */}
        {found && MOODS.map((m, i) => {
          const home = homes[i];
          return (
            <Link key={m.text} href={home ? `/properties/${home.id}` : '/tim'} className="mood-slide group" data-on={i === at ? '' : undefined} inert={i !== at}>
              <Photo src={home?.cover ?? m.photo} sizes="(min-width: 1024px) 60vw, 100vw" />
              {home ? <>
                <span className="flex items-end justify-between gap-6">
                  <span className="min-w-0">
                    <b className="block font-display text-3xl leading-tight sm:text-4xl">{home.title}</b>
                    <span className="mt-1 block text-lg">{home.city}, <b>{money(home.nightlyPrice)}</b> mỗi đêm</span>
                    <span className="mt-2.5 grid gap-1">{why(home.reasons).map((r) => <span key={r} className="flex items-baseline gap-2.5"><svg viewBox="0 0 16 12" aria-hidden="true" className="w-4 shrink-0 text-turquoise" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m2 6 4 4 8-8" /></svg>{r}</span>)}</span>
                  </span>
                  <span className="flex min-h-11 shrink-0 items-center rounded-full bg-white px-5 font-semibold text-night transition-colors group-hover:bg-turquoise max-lg:hidden">Xem căn này</span>
                </span>
              </> : <><b className="block font-display text-3xl leading-tight">Chưa có căn nào hợp</b><span className="mt-1 block text-lg">Xem các căn khác đang mở đặt</span></>}
            </Link>
          );
        })}
      </div>
      <div className="grid gap-3 px-1 pb-1 lg:hidden"><p className="text-mute">{now.sub}</p><Link href={total ? `/tim?${now.q}` : '/tim'} className="btn">{total ? `Xem cả ${total} căn` : 'Xem mọi căn'}</Link></div>
    </div>
  );
}
