import type { ReactNode } from 'react';
import { Footer } from '@/components/footer';
import { Backdrop, Waterline } from '@/components/motion-bg';
import { Header } from '@/components/header';

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <Backdrop />
      <Waterline />
      <Header />
      <main className="shell flex-1 pb-20 has-[>.depths:last-child]:pb-0 has-[>.water:last-child]:content-stretch has-[>.water:last-child]:pb-0">{children}</main>
      <Footer />
    </div>
  );
}
