'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { createContext, type ReactNode, useCallback, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { forgetSearches } from '@/lib/search';
import type { Role, User } from '@/lib/types';
import { forgetKept } from '@/lib/use-load';

const Context = createContext<{ user: User | null | undefined; setUser: (u: User | null) => void }>({ user: undefined, setUser: () => {} });
/** user là undefined khi đang kiểm tra, null khi chưa đăng nhập */
export const useSession = () => useContext(Context);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, keep] = useState<User | null | undefined>(undefined);
  const setUser = useCallback((u: User | null) => { forgetSearches(); forgetKept(); keep(u); }, []);
  useEffect(() => { api<{ user: User | null }>('/auth/me').then((r) => keep(r.user)).catch(() => keep(null)); }, []);
  return <Context value={{ user, setUser }}>{children}</Context>;
}

/** Chỉ ẩn giao diện. Quyền thật luôn do API kiểm tra. */
export function Require({ role, children }: { role?: Role; children: ReactNode }) {
  const { user } = useSession();
  const path = usePathname();
  if (user === undefined) return <p className="text-mute">Đang tải…</p>;
  if (!user) return <p>Bạn cần <Link className="text-sea underline" href={`/login?next=${encodeURIComponent(path)}`}>đăng nhập</Link> để xem trang này.</p>;
  if (role && user.role !== role) return <p>Tài khoản của bạn không có quyền xem trang này.</p>;
  return children;
}
