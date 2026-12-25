'use client';
import { motion } from 'motion/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { money } from '@/lib/format';
import { PHOTO } from '@/lib/photo';
import { toRequest } from '@/lib/search';
import type { Catalogue, SearchResult } from '@/lib/types';
import { Photo } from './photo';

/** tone là sắc riêng của từng tâm trạng, phủ từ chân thẻ lên để chữ trắng luôn đọc được trên ảnh. */
const MOODS = [
  { text: 'Quẩy tới sáng', sub: 'Karaoke, BBQ, đủ chỗ cho 12 người', q: 'groupType=friends&purpose=party&guests=12&amenities=karaoke&amenities=bbq', photo: PHOTO.party, tone: '#6b1f2e', at: 'center 30%', size: 'sm:col-span-2 sm:row-span-2 max-sm:min-h-[23rem]', big: true },
  { text: 'Cả nhà cùng đi', sub: 'Có phòng ngủ tầng trệt cho ông bà', q: 'groupType=family&guests=8&children=2&elderly=2&amenities=ground_floor_room', photo: PHOTO.family, tone: '#1d4a2c', at: 'center 48%', size: 'sm:col-span-2' },
  { text: 'Hai đứa mình', sub: 'Homestay nghỉ dưỡng', q: 'groupType=couple&purpose=relax&guests=2&propertyType=HOMESTAY', photo: PHOTO.couple, tone: '#4a2358', at: 'center 60%', size: '' },
  { text: 'Chạy deadline', sub: 'Có wifi và bàn làm việc', q: 'purpose=work&guests=4&amenities=wifi&amenities=workspace', photo: PHOTO.work, tone: '#00424d', at: 'center', size: '' },
];

export function Moods({ catalogue }: { catalogue: Catalogue | null }) {
  const [found, setFound] = useState<(SearchResult | null)[]>([]);
  useEffect(() => {
    if (!catalogue) return;
    let live = true;
    // Số căn chỉ để tham khảo: tìm lỗi thì thẻ vẫn dùng được, chỉ không hiện số
    Promise.all(MOODS.map((m) => api<SearchResult>('/search', { body: toRequest(new URLSearchParams(`${m.q}&ads=0`), catalogue) }).catch(() => null))).then((r) => { if (live) setFound(r); });
    return () => { live = false; };
  }, [catalogue]);
  return (
    <div className="mt-9 grid gap-x-4 gap-y-8 sm:auto-rows-[16rem] sm:grid-cols-4">
      {MOODS.map((m, i) => {
        const homes = found[i]?.items ?? [];
        const total = found[i]?.total ?? 0;
        return (
          <motion.div key={m.text} className={`mood rise frame group relative min-h-[15rem] rounded-[28px] shadow-mid ${m.size}`} whileHover={{ y: -6 }} whileTap={{ scale: 0.98 }} transition={{ type: 'spring', duration: 0.5, bounce: 0.2 }}>
            <span className="absolute inset-0 overflow-hidden rounded-[28px]" style={{ background: m.tone }}>
              <span className="settle absolute inset-0"><span className="mood-photo absolute inset-0" style={{ '--at': m.at } as React.CSSProperties}><Photo src={m.photo} sizes={m.big ? '(min-width: 640px) 50vw, 100vw' : '(min-width: 640px) 30vw, 100vw'} /></span></span>
              <span className="absolute inset-0" style={{ background: `linear-gradient(to top, ${m.tone} 12%, ${m.tone}d9 38%, ${m.tone}40 66%, transparent)` }} />
            </span>
            {/* Ảnh những căn hợp nhất nhô lên khỏi mép thẻ, xòe ra khi rê chuột */}
            {homes.length > 0 && <span aria-hidden="true" className="absolute -top-5 right-5 flex">{homes.slice(0, m.big ? 3 : 2).map((h) => <span key={h.id} className={`mood-home relative block overflow-hidden rounded-2xl border-[3px] border-white shadow-high ${m.big ? 'size-20 sm:size-24' : 'size-16'}`}><Photo src={h.cover} sizes="96px" /></span>)}</span>}
            <Link href={`/tim?${m.q}`} className="absolute inset-0 flex flex-col justify-end rounded-[28px] p-5 text-white sm:p-6">
              <span className={`font-display leading-none font-extrabold ${m.big ? 'text-5xl lg:text-7xl' : 'text-3xl'}`}>{m.text}</span>
              <span className="mt-2">{m.sub}</span>
              {homes[0] && <span className="mood-more"><span className="block overflow-hidden"><span className="block pt-2 text-sm">Hợp nhất: <b>{homes[0].title}</b>, {money(homes[0].nightlyPrice)} mỗi đêm</span></span></span>}
              {total > 0 && <span className="mt-3 self-start rounded-full bg-white px-3.5 py-1.5 text-sm font-bold text-ink">{total} căn phù hợp</span>}
            </Link>
          </motion.div>
        );
      })}
    </div>
  );
}
