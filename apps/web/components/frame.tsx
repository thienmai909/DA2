'use client';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { Footer } from './footer';
import { Header } from './header';
import { Backdrop, Waterline } from './motion-bg';

/** Khung chung của mọi trang. Trang quản trị và trang chủ nhà dùng nền phẳng, không chạy hiệu ứng nào (data-calm). */
export function Frame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const calm = /^\/(admin|host)(\/|$)/.test(path);
  return (
    <div className="flex min-h-dvh flex-col" data-calm={calm ? '' : undefined}>
      <Backdrop path={path} calm={calm} />
      {!calm && <Waterline />}
      <Header />
      <main className="shell flex-1 pb-20 has-[>.depths:last-child]:pb-0">{children}</main>
      <Footer calm={calm} />
    </div>
  );
}
