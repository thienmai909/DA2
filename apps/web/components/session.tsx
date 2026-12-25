'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { createContext, type ReactNode, useContext, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import type { Role, User } from '@/lib/types';

const Context = createContext<{ user: User | null | undefined; setUser: (u: User | null) => void }>({ user: undefined, setUser: () => {} });
/** user là undefined khi đang kiểm tra, null khi chưa đăng nhập */
export const useSession = () => useContext(Context);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  useEffect(() => { api<{ user: User | null }>('/auth/me').then((r) => setUser(r.user)).catch(() => setUser(null)); }, []);
  return <Context value={{ user, setUser }}>{children}</Context>;
}

export function Header() {
  const { user, setUser } = useSession();
  const router = useRouter();
  const path = usePathname();
  const link = (href: string, text: string, extra = '') => (
    <Link href={href} aria-current={path === href ? 'page' : undefined} className={`inline-flex min-h-11 shrink-0 items-center rounded-full px-2 font-medium hover:underline aria-[current=page]:font-bold sm:px-3 ${extra}`}>{text}</Link>
  );
  async function logout() {
    await api('/auth/logout', { method: 'POST' });
    setUser(null);
    router.push('/');
  }
  return (
    <header className={`shell ${path === '/' ? 'absolute inset-x-0 top-0 z-10' : 'relative z-10 bg-white shadow-low'}`}>
      <nav className="flex flex-wrap items-center justify-between py-3">
        <Link href="/" className="font-display text-2xl font-extrabold sm:text-3xl">Nguyên Căn</Link>
        <div className="-mx-2 flex max-w-[calc(100%+1rem)] items-center gap-x-1 overflow-x-auto [scrollbar-width:none] sm:-mx-3">
        {link('/tim', 'Tìm nhà')}
        {user && link('/bookings', 'Đơn của tôi')}
        {user?.role === 'HOST' && link('/host', 'Nhà cho thuê')}
        {user?.role === 'ADMIN' && link('/admin', 'Quản trị')}
        {user === null && <>{link('/login', 'Đăng nhập')}{link('/register', 'Đăng ký', 'max-sm:hidden')}</>}
        {user && <button onClick={logout} className="min-h-11 shrink-0 rounded-full px-2 font-medium hover:underline sm:px-3">Đăng xuất<span className="max-sm:hidden"> ({user.fullName})</span></button>}
        </div>
      </nav>
    </header>
  );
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
