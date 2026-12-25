'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { CITIES, SITE } from '@/lib/site';
import { Logo } from './logo';
import { FooterWaves, MotionToggle } from './motion-bg';
import { useSession } from './session';

const item = 'inline-flex min-h-11 items-center hover:underline sm:min-h-9';

function Column({ title, wide, children }: { title: string; wide?: boolean; children: ReactNode }) {
  return <div className={wide ? 'max-lg:col-span-2' : ''}><h2 className="mb-1 text-xl!">{title}</h2>{children}</div>;
}
const Links = ({ items }: { items: [string, string][] }) => <ul>{items.map(([text, href]) => <li key={href}><Link href={href} className={item}>{text}</Link></li>)}</ul>;

export function Footer() {
  const { user } = useSession();
  const path = usePathname();
  const staff = path.startsWith('/admin'); // trang quản trị chỉ cần dòng cuối
  const year = new Date().getFullYear();
  return (
    <footer className="shell relative bg-abyss pt-8 pb-5 text-white max-lg:in-[:has(#dat-phong)]:pb-24">
      <FooterWaves />
      <div className="relative">
        {!staff && <div className="grid gap-x-8 gap-y-7 pb-8 grid-cols-2 lg:grid-cols-[1.5fr_.8fr_1fr_1.4fr]">
          <div className="max-lg:col-span-2">
            <Link href="/" className="mb-3 inline-block"><Logo dark className="text-4xl!" /></Link>
            <p className="max-w-[32ch] text-pale">{SITE.tagline}</p>
            <p className="mt-3 max-w-[38ch] text-sm text-pale">Hủy trước ngày nhận phòng từ 7 ngày được hoàn đủ tiền cọc, từ 3 tới 6 ngày hoàn một nửa.</p>
          </div>
          <Column title="Điểm đến"><Links items={CITIES.map((c) => [c, `/tim?city=${encodeURIComponent(c)}`])} /></Column>
          <Column title="Dành cho bạn"><Links items={[
            ['Tìm nhà', '/tim'],
            ...(user ? [['Đơn của tôi', '/bookings']] : [['Đăng nhập', '/login']]) as [string, string][],
            user?.role === 'HOST' ? ['Nhà cho thuê', '/host'] : ['Cho thuê nhà', '/register'],
          ]} /></Column>
          <Column title="Liên hệ" wide>
            <address className="not-italic">
              <a href={`tel:${SITE.phone.replace(/\s/g, '')}`} className={`${item} font-semibold`}>{SITE.phone}</a><br />
              <a href={`mailto:${SITE.email}`} className={item}>{SITE.email}</a>
              <p className="py-1">{SITE.address}</p>
              <p className="py-1 text-pale">{SITE.hours}</p>
            </address>
            {SITE.sample && <p className="mt-1 w-fit rounded-full bg-white/12 px-3 py-1 text-sm">Thông tin mẫu, chờ cập nhật</p>}
            {SITE.socials.length > 0 && <ul className="flex flex-wrap gap-x-5">{SITE.socials.map((s) => <li key={s.href}><a href={s.href} rel="noopener noreferrer" target="_blank" className={item}>{s.text}</a></li>)}</ul>}
          </Column>
        </div>}
        <div className="flex flex-wrap items-center justify-between gap-x-6 border-t border-white/20 pt-3 text-sm"><p suppressHydrationWarning>© {year > SITE.since ? `${SITE.since}-${year}` : SITE.since} {SITE.name}</p><MotionToggle /></div>
      </div>
    </footer>
  );
}
