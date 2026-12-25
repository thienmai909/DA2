'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useState } from 'react';
import { Drawer } from './popup';

const GROUPS: [string, [string, string][]][] = [
  ['', [['/admin', 'Tổng quan']]],
  ['Dữ liệu', [['/admin/homes', 'Căn nhà'], ['/admin/import', 'Nhập từ Excel'], ['/admin/amenities', 'Tiện ích'], ['/admin/hosts', 'Chủ nhà']]],
  ['Đơn và tiền', [['/admin/bookings', 'Đơn đặt phòng'], ['/admin/commission', 'Hoa hồng'], ['/admin/ads', 'Quảng cáo'], ['/admin/ledger', 'Dòng tiền']]],
  ['Hệ thống', [['/admin/rules', 'Hệ chuyên gia'], ['/admin/logs', 'Nhật ký']]],
];
const ALL = GROUPS.flatMap(([, links]) => links);

function Menu({ path, done }: { path: string; done?: () => void }) {
  return (
    <nav aria-label="Quản trị" className="grid gap-4">{GROUPS.map(([name, links]) => (
      <div key={name}>{name && <p className="px-3 pb-1 text-sm text-mute">{name}</p>}
        <ul>{links.map(([href, text]) => <li key={href}><Link href={href} onClick={done} className="admin-link" aria-current={path === href || (href !== '/admin' && path.startsWith(`${href}/`)) ? 'page' : undefined}>{text}</Link></li>)}</ul>
      </div>
    ))}</nav>
  );
}

/** Khung trang quản trị: menu theo nhóm bên trái, trên điện thoại là một nút mở menu. */
export function AdminShell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);
  const here = [...ALL].reverse().find(([href]) => path === href || path.startsWith(`${href}/`))?.[1] ?? 'Quản trị';
  return (
    <div className="grid items-start gap-x-8 gap-y-4 pt-5 lg:grid-cols-[13rem_minmax(0,1fr)] lg:pt-8">
      <aside className="sticky top-22 max-lg:hidden"><Menu path={path} /></aside>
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
