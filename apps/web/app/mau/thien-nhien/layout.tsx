import { Alegreya, Alegreya_Sans } from 'next/font/google';
import type { ReactNode } from 'react';

const display = Alegreya({ subsets: ['vietnamese', 'latin'], weight: ['500', '700'], variable: '--display' });
const body = Alegreya_Sans({ subsets: ['vietnamese', 'latin'], weight: ['400', '500', '700'], variable: '--body' });
export default function Layout({ children }: { children: ReactNode }) { return <div className={`mau tn text-lg ${display.variable} ${body.variable}`}>{children}</div>; }
