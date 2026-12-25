import type { Metadata } from 'next';
import { Be_Vietnam_Pro } from 'next/font/google';
import type { ReactNode } from 'react';
import { SessionProvider } from '@/components/session';
import './globals.css';

const font = Be_Vietnam_Pro({ subsets: ['vietnamese', 'latin'], weight: ['400', '500', '600', '700'], variable: '--font-vn' });
export const metadata: Metadata = { title: 'Nguyên Căn', description: 'Tìm và đặt homestay, villa nguyên căn' };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="vi" className={font.variable}><body><SessionProvider><main className="mx-auto max-w-6xl px-4 py-6">{children}</main></SessionProvider></body></html>;
}
