import type { ReactNode } from 'react';
import { Header } from '@/components/session';

export default function Layout({ children }: { children: ReactNode }) {
  return <><Header /><main className="shell pb-20">{children}</main></>;
}
