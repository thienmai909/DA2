'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { Drawer } from './popup';

const GROUPS: [string, [string, string][]][] = [
  ['', [['/admin', 'Tổng quan']]],
  ['Dữ liệu', [['/admin/homes', 'Căn nhà'], ['/admin/import', 'Nhập từ Excel'], ['/admin/amenities', 'Tiện ích'], ['/admin/hosts', 'Chủ nhà']]],
  ['Đơn và tiền', [['/admin/bookings', 'Đơn đặt phòng'], ['/admin/commission', 'Hoa hồng'], ['/admin/ads', 'Quảng cáo'], ['/admin/ledger', 'Dòng tiền']]],
  ['Hệ thống', [['/admin/rules', 'Hệ chuyên gia'], ['/admin/logs', 'Nhật ký']]],
];
const ALL = GROUPS.flatMap(([, links]) => links);

/* Hình nhỏ ở đầu mỗi khối, giúp nhận ra nhóm trước khi đọc chữ */
const ICONS: Record<string, string> = {
  'Dữ liệu': 'M3.5 11 12 4l8.5 7M6 9.5V20h12V9.5M10 20v-5.5h4V20',
  'Đơn và tiền': 'M4 7.5h16v11H4zM4 11.5h16M7.5 15.5h3',
  'Hệ thống': 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5',
};

function Menu({ path, done }: { path: string; done?: () => void }) {
  return (
    <nav aria-label="Quản trị" className="grid gap-3">{GROUPS.map(([name, links]) => (
      <section key={name} aria-label={name || 'Tổng quan'} className="overflow-hidden rounded-2xl border border-line bg-card shadow-low">
        {name && <p className="flex items-center gap-2 border-b border-line bg-pale px-3.5 py-1.5 font-bold"><svg viewBox="0 0 24 24" aria-hidden="true" className="size-5 shrink-0 text-sea" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[name]} /></svg>{name}</p>}
        <ul className="p-1.5">{links.map(([href, text]) => <li key={href}><Link href={href} onClick={done} className="admin-link" aria-current={path === href || (href !== '/admin' && path.startsWith(`${href}/`)) ? 'page' : undefined}>{text}</Link></li>)}</ul>
      </section>
    ))}</nav>
  );
}

/** Khung trang quản trị: menu theo nhóm bên trái, trên điện thoại là một nút mở menu. */
export function AdminShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  // Màn hình thấp: menu tự cuộn để luôn thấy mục đang mở
  const side = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = side.current, now = box?.querySelector('[aria-current=page]');
    if (!box || !now) return;
    const a = box.getBoundingClientRect(), b = now.getBoundingClientRect();
    if (b.bottom > a.bottom - 24) box.scrollTop += b.bottom - a.bottom + 24;
    else if (b.top < a.top + 12) box.scrollTop -= a.top + 12 - b.top;
  }, [path]);
  const here = [...ALL].reverse().find(([href]) => path === href || path.startsWith(`${href}/`))?.[1] ?? 'Quản trị';
  return (
    <div className="grid items-start gap-x-8 gap-y-4 pt-5 lg:grid-cols-[13rem_minmax(0,1fr)] lg:pt-8">
      <aside ref={side} className="sticky top-19 -mx-3 -mt-3 max-h-[calc(100dvh-8.25rem)] overflow-y-auto overscroll-contain px-3 pt-3 pb-5 [scrollbar-width:none] max-lg:hidden"><Menu path={path} /></aside>
      <button type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" className="btn-quiet justify-between! lg:hidden"><span><span className="text-mute">Quản trị:</span> <b>{here}</b></span><svg viewBox="0 0 12 8" aria-hidden="true" className="w-3 text-sea" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m1.5 1.5 4.5 5 4.5-5" /></svg></button>
      <Drawer open={open} title="Quản trị" onClose={() => setOpen(false)}><div className="px-3 pb-6"><Menu path={path} done={() => setOpen(false)} /></div></Drawer>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
/** Đầu mỗi trang quản trị: tên, một câu nói trang này để làm gì, và các nút chính. */
export const AdminHead = ({ title, text, children }: { title: string; text?: ReactNode; children?: ReactNode }) => (
  <div className="mb-5 flex flex-wrap items-end justify-between gap-x-6 gap-y-3"><div className="min-w-0"><h1>{title}</h1>{text && <p className="mt-1 max-w-[65ch] text-mute">{text}</p>}</div>{children && <div className="flex flex-wrap gap-2">{children}</div>}</div>
);
