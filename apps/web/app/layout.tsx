import type { Metadata } from 'next';
import { Baloo_2, Be_Vietnam_Pro, Dancing_Script, Tinos } from 'next/font/google';
import type { ReactNode } from 'react';
import { SessionProvider } from '@/components/session';
import { PROMO_KEY, SITE } from '@/lib/site';
import { THEME_SCRIPT } from '@/lib/theme';
import './globals.css';

const font = Be_Vietnam_Pro({ subsets: ['vietnamese', 'latin'], weight: ['400', '500', '600', '700'], variable: '--font-vn' });
const display = Baloo_2({ subsets: ['vietnamese', 'latin'], weight: ['700', '800'], variable: '--font-baloo' });
// Trang khách: chữ đọc là Times New Roman có sẵn trên máy; Tinos cùng kích thước chữ, dùng cho máy không có (Android, Linux)
const serif = Tinos({ subsets: ['vietnamese', 'latin'], weight: ['400', '700'], variable: '--font-tinos', preload: false });
const script = Dancing_Script({ subsets: ['vietnamese', 'latin'], weight: '700', variable: '--font-script', preload: false });
export const metadata: Metadata = { title: SITE.name, description: 'Tìm và đặt homestay, villa nguyên căn' };

// Chạy trước khi trang vẽ: người đã đóng dải ưu đãi hoặc đã tắt chuyển động không thấy trang giật
const BEFORE = `try{var s=localStorage,d=document.documentElement;s.getItem('uu-dai')==='${PROMO_KEY}'&&d.setAttribute('data-no-promo','');s.getItem('nen-dong')==='tat'&&d.setAttribute('data-still','');${THEME_SCRIPT}}catch(e){}`;

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="vi" className={`${font.variable} ${display.variable} ${serif.variable} ${script.variable}`} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: BEFORE }} /></head><body suppressHydrationWarning><SessionProvider>{children}</SessionProvider></body></html>;
}
