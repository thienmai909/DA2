import type { ReactNode } from 'react';
import { AdminShell } from '@/components/admin-shell';
import { Require } from '@/components/session';

export default function Layout({ children }: { children: ReactNode }) { return <Require role="ADMIN"><AdminShell>{children}</AdminShell></Require>; }
