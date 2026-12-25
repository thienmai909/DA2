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
  return <Context value={{ user, setUser }}><Header />{children}</Context>;
}

function Header() {
  const { user, setUser } = useSession();
  const router = useRouter();
  const path = usePathname();
  const link = (href: string, text: string) => (
    <Link href={href} aria-current={path === href ? 'page' : undefined} className="rounded px-2 py-1 text-sm hover:text-pine aria-[current=page]:font-semibold aria-[current=page]:text-pine">{text}</Link>
  );
  async function logout() {
    await api('/auth/logout', { method: 'POST' });
    setUser(null);
    router.push('/');
  }
  return (
    <header className="border-b border-line bg-white">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3">
        <Link href="/" className="mr-auto text-lg font-bold text-pine">Nguyên Căn</Link>
        {link('/', 'Tìm nhà')}
        {user && link('/bookings', 'Đơn của tôi')}
        {user?.role === 'HOST' && link('/host', 'Nhà cho thuê')}
        {user?.role === 'ADMIN' && link('/admin', 'Quản trị')}
        {user === null && <>{link('/login', 'Đăng nhập')}{link('/register', 'Đăng ký')}</>}
        {user && <button onClick={logout} className="rounded px-2 py-1 text-sm text-mute hover:text-ink">Đăng xuất ({user.fullName})</button>}
      </nav>
    </header>
  );
}

/** Chỉ ẩn giao diện. Quyền thật luôn do API kiểm tra. */
export function Require({ role, children }: { role?: Role; children: ReactNode }) {
  const { user } = useSession();
  const path = usePathname();
  if (user === undefined) return <p className="text-mute">Đang tải…</p>;
  if (!user) return <p>Bạn cần <Link className="text-pine underline" href={`/login?next=${encodeURIComponent(path)}`}>đăng nhập</Link> để xem trang này.</p>;
  if (role && user.role !== role) return <p>Tài khoản của bạn không có quyền xem trang này.</p>;
  return children;
}
