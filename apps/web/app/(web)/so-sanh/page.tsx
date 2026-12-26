'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { type ReactNode, Suspense, useEffect, useState } from 'react';
import { Photo } from '@/components/photo';
import { ErrorNote, Loading, Star } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { MAX_COMPARE, setCompare, useCompare } from '@/lib/compare';
import { money, TYPE } from '@/lib/format';
import type { Property } from '@/lib/types';

/** Căn không mở được thì giữ câu báo lỗi, để khách bỏ ra mà vẫn so sánh được các căn còn lại */
type Loaded = Record<string, Property | string>;

function Compare() {
  const list = useCompare();
  const query = useSearchParams().toString();
  const [loaded, setLoaded] = useState<Loaded>({});
  const ids = list.map((x) => x.id).join();
  useEffect(() => {
    let live = true;
    for (const id of ids.split(',').filter(Boolean)) api<Property>(`/properties/${id}`).then((p) => { if (live) setLoaded((l) => ({ ...l, [id]: p })); }).catch((e) => { if (live) setLoaded((l) => ({ ...l, [id]: errorText(e) })); });
    return () => { live = false; };
  }, [ids]);
  const back = `/tim${query ? `?${query}` : ''}`;
  if (!list.length) return <div className="panel mt-6 grid justify-items-start gap-3"><h2>Chưa chọn căn nào</h2><p>Ở trang Tìm nhà, đánh dấu ô So sánh trên tối đa {MAX_COMPARE} căn rồi quay lại đây.</p><Link href={back} className="btn-go">Tìm nhà</Link></div>;
  const homes = list.map((x) => loaded[x.id]).filter((p): p is Property => typeof p === 'object');
  const failed = list.filter((x) => typeof loaded[x.id] === 'string');
  const waiting = list.some((x) => !loaded[x.id]);
  const has = (p: Property, code: string) => p.amenities.some((a) => a.code === code);
  const amenities = [...new Map(homes.flatMap((p) => p.amenities).map((a) => [a.code, a.name]))].sort((a, b) => homes.filter((p) => has(p, a[0])).length - homes.filter((p) => has(p, b[0])).length);
  /** Đánh dấu ô tốt nhất khi các căn thật sự khác nhau */
  const best = (value: (p: Property) => number, low?: boolean) => { const all = homes.map(value); const top = low ? Math.min(...all) : Math.max(...all); return homes.length > 1 && new Set(all).size > 1 ? (p: Property) => value(p) === top : () => false; };
  const rows: [string, (p: Property) => ReactNode, ((p: Property) => boolean)?][] = [
    ['Giá một đêm', (p) => money(p.basePrice), best((p) => p.basePrice, true)],
    ['Đêm thứ Sáu, thứ Bảy', (p) => money(p.weekendPrice ?? p.basePrice), best((p) => p.weekendPrice ?? p.basePrice, true)],
    ['Phí dọn dẹp', (p) => (p.cleaningFee ? money(p.cleaningFee) : 'Miễn phí'), best((p) => p.cleaningFee, true)],
    ['Đặt cọc', (p) => `${p.depositPercent}%`],
    ['Loại nhà', (p) => TYPE[p.type]],
    ['Khách tối đa', (p) => `${p.maxGuests} khách`, best((p) => p.maxGuests)],
    ['Phòng ngủ', (p) => p.bedrooms, best((p) => p.bedrooms)],
    ['Giường', (p) => p.beds, best((p) => p.beds)],
    ['Phòng tắm', (p) => p.bathrooms, best((p) => p.bathrooms)],
    ['Diện tích', (p) => (p.areaM2 === null ? 'Chưa rõ' : `${p.areaM2.toLocaleString('vi-VN')} m²`), homes.some((p) => p.areaM2 === null) ? () => false : best((p) => p.areaM2 ?? 0)],
    ['Đánh giá', (p) => (p.ratingCount ? <><Star /> {p.ratingAvg.toLocaleString('vi-VN', { minimumFractionDigits: 1 })} ({p.ratingCount})</> : 'Chưa có'), best((p) => (p.ratingCount ? p.ratingAvg : 0))],
    ...amenities.map(([code, name]): [string, (p: Property) => ReactNode] => [name, (p) => (has(p, code) ? 'Có' : <span className="text-mute">Không</span>)]),
  ];
  const drop = (id: string) => setCompare(list.filter((x) => x.id !== id));
  return (
    <div className="mt-5 grid gap-4">
      {failed.map((x) => <div key={x.id} className="flex flex-wrap items-center gap-3"><ErrorNote text={`${x.title}: ${loaded[x.id] as string}`} /><button type="button" className="btn-quiet" onClick={() => drop(x.id)}>Bỏ căn này</button></div>)}
      {waiting && !homes.length && <Loading rows={6} />}
      {homes.length > 0 && <div className="overflow-x-auto overscroll-x-contain rounded-[18px] border border-line bg-card" tabIndex={0} role="region" aria-label="Bảng so sánh">
        <table className="versus" style={{ '--n': homes.length } as React.CSSProperties}>
          <thead><tr><td />{homes.map((p) => <th key={p.id} scope="col"><Link href={`/properties/${p.id}${query ? `?${query}` : ''}`} className="group block"><span className="relative block aspect-3/2 overflow-hidden rounded-xl"><Photo src={p.media.find((m) => m.kind === 'IMAGE')?.url ?? null} sizes="(min-width: 768px) 30vw, 45vw" /></span><span className="mt-2 block text-lg leading-snug group-hover:text-sea sm:text-xl">{p.title}</span><span className="block text-sm font-normal text-mute">{p.city}</span></Link><button type="button" aria-label={`Bỏ ${p.title}`} onClick={() => drop(p.id)} className="min-h-11 text-sm font-normal text-sea underline underline-offset-4">Bỏ ra</button></th>)}</tr></thead>
          <tbody>{rows.map(([name, value, top]) => <tr key={name}><th scope="row">{name}</th>{homes.map((p) => <td key={p.id} data-best={top?.(p) ? '' : undefined}>{value(p)}</td>)}</tr>)}</tbody>
          <tfoot><tr><td />{homes.map((p) => <td key={p.id}><Link href={`/properties/${p.id}${query ? `?${query}` : ''}`} className="btn-go w-full px-2!">Xem căn</Link></td>)}</tr></tfoot>
        </table>
      </div>}
      <div className="flex flex-wrap gap-3">{list.length < MAX_COMPARE && <Link href={back} className="btn-quiet">Thêm căn khác</Link>}<button type="button" className="btn-quiet" onClick={() => setCompare([])}>Bỏ hết</button></div>
    </div>
  );
}
export default function Page() { return <><h1 className="mt-7 sm:mt-10">So sánh các căn</h1><p className="mt-2 text-lg">Đặt tối đa {MAX_COMPARE} căn cạnh nhau. Ô tô màu là căn trội hơn ở dòng đó.</p><Suspense><Compare /></Suspense></>; }
