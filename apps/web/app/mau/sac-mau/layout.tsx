import { Baloo_2 } from 'next/font/google';
import type { ReactNode } from 'react';

const display = Baloo_2({ subsets: ['vietnamese', 'latin'], weight: ['700', '800'], variable: '--display' });
export default function Layout({ children }: { children: ReactNode }) { return <div className={`mau sm [--body:var(--font-vn)] ${display.variable}`}>{children}</div>; }
