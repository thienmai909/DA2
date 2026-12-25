import Link from 'next/link';
import type { ReactNode } from 'react';
import { Header } from '@/components/session';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Header />
      <main className="shell flex-1 pb-20 has-[>.depths:last-child]:pb-0">{children}</main>
      <footer className="shell bg-abyss py-8 text-white max-lg:in-[:has(#dat-phong)]:pb-28"><div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-3"><p><b className="font-display text-2xl">Nguyên Căn</b><span className="block text-pale">Homestay và villa cho cả nhóm</span></p><nav aria-label="Cuối trang" className="flex gap-6"><Link className="py-2 hover:underline" href="/tim">Tìm nhà</Link><Link className="py-2 hover:underline" href="/register">Cho thuê nhà</Link></nav></div></footer>
    </div>
  );
}
