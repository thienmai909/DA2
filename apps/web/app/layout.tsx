import type { Metadata } from 'next';
import { Baloo_2, Be_Vietnam_Pro } from 'next/font/google';
import type { ReactNode } from 'react';
import { SessionProvider } from '@/components/session';
import './globals.css';

const font = Be_Vietnam_Pro({ subsets: ['vietnamese', 'latin'], weight: ['400', '500', '600', '700'], variable: '--font-vn' });
const display = Baloo_2({ subsets: ['vietnamese', 'latin'], weight: ['700', '800'], variable: '--font-baloo' });
export const metadata: Metadata = { title: 'Nguyên Căn', description: 'Tìm và đặt homestay, villa nguyên căn' };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="vi" className={`${font.variable} ${display.variable}`}><body><SessionProvider>{children}</SessionProvider></body></html>;
}
