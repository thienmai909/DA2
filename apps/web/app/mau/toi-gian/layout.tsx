import { Josefin_Sans } from 'next/font/google';
import type { ReactNode } from 'react';

const display = Josefin_Sans({ subsets: ['vietnamese', 'latin'], weight: ['300', '400'], variable: '--display' });
export default function Layout({ children }: { children: ReactNode }) { return <div className={`mau tg [--body:var(--font-vn)] ${display.variable}`}>{children}</div>; }
