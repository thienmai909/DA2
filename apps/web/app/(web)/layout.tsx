import type { ReactNode } from 'react';
import { Header } from '@/components/session';

export default function Layout({ children }: { children: ReactNode }) {
  return <><Header /><main className="mx-auto max-w-6xl px-4 py-6">{children}</main></>;
}
