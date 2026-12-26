'use client';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { CITIES, SITE } from '@/lib/site';
import { Logo } from './logo';
import { useSession } from './session';

const item = 'inline-flex min-h-11 items-center text-mist transition-colors hover:text-go hover:underline md:min-h-9';
function Column({ title, wide, children }: { title: string; wide?: boolean; children: ReactNode }) {
  return <div className={wide ? 'max-md:col-span-2' : ''}><h2 className="mb-1.5 text-xl! text-white">{title}</h2>{children}</div>;
}
const Links = ({ items }: { items: [string, string][] }) => <ul>{items.map(([text, href]) => <li key={href}><Link href={href} className={item}>{text}</Link></li>)}</ul>;

export function Footer({ calm, quiet }: { calm: boolean; /** Trang đã có nút chính riêng thì chân trang không thêm nút nào */ quiet?: boolean }) {
  const { user } = useSession();
  const year = new Date().getFullYear();
  const own = <p suppressHydrationWarning>© {year > SITE.since ? `${SITE.since}-${year}` : SITE.since} {SITE.name}</p>;
  if (calm) return <footer className="shell bg-abyss py-1 text-white"><div className="flex min-h-14 items-center text-sm">{own}</div></footer>;
  return (
    <footer className="shell bg-abyss pt-10 pb-6 text-sm text-white max-lg:in-[:has(#dat-phong)]:pb-28 max-lg:in-[:has([data-compare-bar])]:pb-32">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-5 border-b border-white/20 pb-7">
          <div><Link href="/" className="flex min-h-11 w-fit items-center rounded-lg text-[#8db9f0]"><Logo plain className="text-3xl!" /></Link><p className="mt-1 text-mist">{SITE.tagline}</p></div>
          {!quiet && <Link href="/tim" className="btn-go px-7!">Tìm nhà</Link>}
        </div>
        <div className="grid grid-cols-2 gap-x-6 gap-y-7 py-8 md:grid-cols-3 lg:grid-cols-5">
          <Column title="Hỗ trợ"><Links items={[['Cách đặt nhà', '/#cach-dat'], ['Câu hỏi thường gặp', '/#cau-hoi'], ['Đơn của tôi', '/bookings']]} /></Column>
          <Column title="Khám phá"><Links items={[['Tìm nhà', '/tim'], ['So sánh các căn', '/so-sanh'], ['Căn có bể bơi', '/tim?amenities=pool'], ['Được khen nhiều', '/tim?sort=rating']]} /></Column>
          <Column title="Điểm đến"><Links items={CITIES.map((c) => [c, `/tim?city=${encodeURIComponent(c)}`])} /></Column>
          <Column title="Dành cho chủ nhà"><Links items={user?.role === 'HOST' ? [['Nhà cho thuê', '/host'], ['Đăng căn mới', '/host/properties/new']] : [['Cho thuê nhà', '/register'], ['Đăng nhập', '/login']]} /></Column>
          <Column title="Liên hệ" wide>
            <address className="text-mist not-italic">
              <a href={`tel:${SITE.phone.replace(/\s/g, '')}`} className={`${item} font-bold`}>{SITE.phone}</a><br />
              <a href={`mailto:${SITE.email}`} className={item}>{SITE.email}</a>
              <p className="py-1">{SITE.address}</p>
              <p className="py-1">{SITE.hours}</p>
            </address>
            {SITE.sample && <p className="mt-1 w-fit rounded-lg border border-white/30 px-3 py-1">Thông tin mẫu, chờ cập nhật</p>}
            {SITE.socials.length > 0 && <ul className="flex flex-wrap gap-x-5">{SITE.socials.map((s) => <li key={s.href}><a href={s.href} rel="noopener noreferrer" target="_blank" className={item}>{s.text}</a></li>)}</ul>}
          </Column>
        </div>
        <div className="grid gap-1 border-t border-white/20 pt-5 text-center text-mist">{own}<p>Hủy trước ngày nhận phòng từ 7 ngày được hoàn đủ tiền cọc, từ 3 tới 6 ngày hoàn một nửa.</p></div>
      </div>
    </footer>
  );
}
