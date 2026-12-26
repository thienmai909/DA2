import Link from 'next/link';
import { money } from '@/lib/format';
import type { SearchItem } from '@/lib/types';
import { Photo } from './photo';

/** Thẻ một căn trong lưới: ảnh, tên, nơi, sức chứa và giá */
export function HomeCard({ item, sizes = '(min-width: 1024px) 24vw, (min-width: 640px) 45vw, 50vw' }: { item: SearchItem; sizes?: string }) {
  return (
    <article className="lift rise group relative flex h-full flex-col overflow-hidden rounded-[13px] border border-line bg-card sm:rounded-[18px]">
      <span className="relative block aspect-3/2 overflow-hidden"><Photo src={item.cover} alt={`Ảnh ${item.title}`} sizes={sizes} /></span>
      <div className="flex flex-1 flex-col gap-1 p-3 sm:p-4">
        <h3 className="text-[1.0625rem] leading-snug font-bold sm:text-xl"><Link href={`/properties/${item.id}`} className="transition-colors group-hover:text-sea after:absolute after:inset-0">{item.title}</Link></h3>
        <p className="text-base text-mute">{item.city}{item.ratingCount > 0 && <span className="whitespace-nowrap">, ★ {item.ratingAvg.toLocaleString('vi-VN', { minimumFractionDigits: 1 })}</span>}</p>
        <p className="text-base text-mute">{item.maxGuests} khách, {item.bedrooms} phòng ngủ</p>
        <p className="mt-auto pt-1"><b className="text-xl whitespace-nowrap text-sea sm:text-2xl">{money(item.nightlyPrice)}</b> <span className="text-base text-mute">/ đêm</span></p>
      </div>
    </article>
  );
}
/** Chỗ trống giữ sẵn khi đang tải, cùng cỡ với thẻ để trang không nhảy */
export const HomeCardWait = () => <div className="wait aspect-3/4 rounded-[13px]! sm:rounded-[18px]!" />;
export const HOME_GRID = 'grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4 lg:gap-5';
