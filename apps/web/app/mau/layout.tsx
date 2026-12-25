import type { ReactNode } from 'react';
import { Switcher } from '@/components/mau/shared';
import './mau.css';

export default function Layout({ children }: { children: ReactNode }) { return <>{children}<Switcher /></>; }
