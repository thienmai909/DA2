'use client';
import Link from 'next/link';
import { type CSSProperties, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { PHOTO } from '@/lib/photo';
import { toRequest } from '@/lib/search';
import type { Catalogue, SearchResult } from '@/lib/types';
import { Photo } from './photo';

/** Màu giữ nguyên ở cả hai giao diện. Chữ là night hoặc trắng để đạt tương phản trên từng màu. */
const MOODS = [
  { text: 'Quẩy', sub: 'Karaoke, BBQ, đủ chỗ cho 12 người', q: 'groupType=friends&purpose=party&guests=12&amenities=karaoke&amenities=bbq', photo: PHOTO.party, bg: 'var(--color-go)', ink: 'var(--color-night)' },
  { text: 'Cả nhà', sub: 'Có phòng ngủ tầng trệt cho ông bà', q: 'groupType=family&guests=8&children=2&elderly=2&amenities=ground_floor_room', photo: PHOTO.family, bg: 'var(--color-turquoise)', ink: 'var(--color-night)' },
  { text: 'Hai đứa', sub: 'Homestay nghỉ dưỡng, đạp xe quanh vùng', q: 'groupType=couple&purpose=relax&guests=2&propertyType=HOMESTAY', photo: PHOTO.couple, bg: '#00727a', ink: '#fff' },
  { text: 'Deadline', sub: 'Có wifi và bàn làm việc', q: 'purpose=work&guests=4&amenities=wifi&amenities=workspace', photo: PHOTO.work, bg: 'var(--color-aqua)', ink: 'var(--color-night)' },
];

/** Bốn làn cắt chéo. Ảnh là ảnh của căn phù hợp, nên khi có dữ liệu thật thì ảnh tự đúng theo; chưa có căn nào mới dùng ảnh dự phòng. */
export function Moods({ catalogue }: { catalogue: Catalogue | null }) {
  const [found, setFound] = useState<(SearchResult | null)[] | null>(null);
  useEffect(() => {
    if (!catalogue) return;
    let live = true;
    // Tìm lỗi thì thẻ vẫn dùng được, chỉ không có số căn và gợi ý. ads=0 vì đây là xếp hạng thật, không xen quảng cáo
    Promise.all(MOODS.map((m) => api<SearchResult>('/search', { body: toRequest(new URLSearchParams(`${m.q}&ads=0`), catalogue) }).catch(() => null))).then((r) => { if (live) setFound(r); });
    return () => { live = false; };
  }, [catalogue]);
  // Mỗi làn một căn khác nhau: căn hợp nhất đã hiện ở làn trước thì lấy căn kế tiếp
  const used = new Set<string>();
  const homes = MOODS.map((_, i) => { const home = found?.[i]?.items.find((h) => h.cover && !used.has(h.id)); if (home) used.add(home.id); return home; });
  return (
    <ul className="lanes mt-6">
      {MOODS.map((m, i) => {
        const home = homes[i];
        const total = found?.[i]?.total ?? 0;
        return (
          <li key={m.text} className="lane" style={{ '--bg': m.bg, '--ink': m.ink } as CSSProperties}>
            <Link href={`/tim?${m.q}`} className="lane-cut">
              <span className="lane-photo">{found && <Photo src={home?.cover ?? m.photo} sizes="(min-width: 1024px) 30vw, 60vw" />}</span>
              <span className="lane-text">
                <span className="lane-name">{m.text}</span>
                <span className="lane-sub">{m.sub}</span>
                {total > 0 && <span className="lane-count"><b>{total}</b> căn phù hợp<svg viewBox="0 0 16 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 6h13M9.5 1.5 14 6l-4.5 4.5" /></svg></span>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
