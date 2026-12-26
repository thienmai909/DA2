import type { Metadata } from 'next';
import { Baloo_2, Dancing_Script, Tinos } from 'next/font/google';
import type { ReactNode } from 'react';
import { SessionProvider } from '@/components/session';
import { PROMO_KEY, SITE } from '@/lib/site';
import { THEME_SCRIPT } from '@/lib/theme';
import './globals.css';

// Cả web dùng đúng hai phông: Baloo 2 cho logo và tiêu đề, Tinos cho mọi chữ còn lại; Dancing Script chỉ cho câu mời ở trang chủ.
// Tinos cùng dáng, cùng kích thước với Times New Roman. Không gọi thẳng tên Times New Roman vì Android lặng lẽ thay bằng Noto Serif.
const text = Tinos({ subsets: ['vietnamese', 'latin'], weight: ['400', '700'], variable: '--font-tinos' });
const display = Baloo_2({ subsets: ['vietnamese', 'latin'], weight: ['700', '800'], variable: '--font-baloo' });
const script = Dancing_Script({ subsets: ['vietnamese', 'latin'], weight: '700', variable: '--font-script' });
export const metadata: Metadata = { title: `${SITE.name} | Homestay và villa nguyên căn`, description: 'Tìm và đặt homestay, villa nguyên căn' };

// Chạy trước khi trang vẽ: người đã đóng dải ưu đãi hoặc đã tắt chuyển động không thấy trang giật
const BEFORE = `try{var s=localStorage,d=document.documentElement;s.getItem('uu-dai')==='${PROMO_KEY}'&&d.setAttribute('data-no-promo','');s.getItem('nen-dong')==='tat'&&d.setAttribute('data-still','');${THEME_SCRIPT}}catch(e){}`;

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="vi" className={`${text.variable} ${display.variable} ${script.variable}`} suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: BEFORE }} /></head><body suppressHydrationWarning><SessionProvider>{children}</SessionProvider></body></html>;
}
