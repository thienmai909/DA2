'use client';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { type FormEvent, useEffect, useRef, useState } from 'react';
import { api } from '@/lib/api';
import { CITIES, PROMOS, PROMO_KEY } from '@/lib/site';
import { Logo } from './logo';
import { Select } from './select';
import { ThemeToggle } from './theme';
import { useSession } from './session';

const ROLE = { GUEST: 'Khách', HOST: 'Chủ nhà', ADMIN: 'Quản trị viên' };

/** Dải ưu đãi. Đóng rồi thì ẩn cho tới khi đổi PROMO_KEY; đoạn mã ở app/layout.tsx ẩn trước khi trang vẽ để không giật. */
function Promo() {
  const [at, setAt] = useState(0);
  const [hold, setHold] = useState(false);
  useEffect(() => {
    if (hold || PROMOS.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => { if (!document.hidden && !document.documentElement.hasAttribute('data-still')) setAt((i) => (i + 1) % PROMOS.length); }, 6000);
    return () => clearInterval(timer);
  }, [hold]);
  const promo = PROMOS[at];
  if (!promo) return null;
  function close() {
    try { localStorage.setItem('uu-dai', PROMO_KEY); } catch { /* vẫn đóng được cho lần xem này */ }
    document.documentElement.setAttribute('data-no-promo', '');
  }
  return (
    <aside aria-label="Ưu đãi" className="promo shell relative z-40 bg-abyss text-white" onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
      <div className="flex h-11 items-center justify-center gap-2 sm:h-10">
        <div className="relative h-full min-w-0 flex-1 overflow-hidden">
          <AnimatePresence initial={false}>
            <motion.div key={at} initial={{ y: '100%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-100%', opacity: 0 }} transition={{ duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }} className="absolute inset-0">
              <Link href={promo.href} className="flex h-full items-center justify-center group gap-2.5 rounded-full text-sm transition-colors hover:text-turquoise"><b className="shrink-0 rounded-full bg-turquoise px-2.5 py-0.5 text-night max-sm:hidden">{promo.tag}</b><span className="truncate"><span className="sm:hidden">{promo.short}</span><span className="max-sm:hidden">{promo.text}</span></span><svg viewBox="0 0 16 12" aria-hidden="true" className="w-3.5 shrink-0 transition-transform duration-200 group-hover:translate-x-1" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 6h13M9.5 1.5 14 6l-4.5 4.5" /></svg></Link>
            </motion.div>
          </AnimatePresence>
        </div>
        <button type="button" onClick={close} aria-label="Đóng dải ưu đãi" className="-mr-2 grid size-10 shrink-0 place-items-center rounded-full text-xl hover:bg-white/15">×</button>
      </div>
    </aside>
  );
}

/** Ô tìm nhanh, hiện ở màn hình rộng */
function QuickSearch({ wide }: { wide: boolean }) {
  const router = useRouter();
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    router.push(`/tim?${new URLSearchParams([...new FormData(e.currentTarget)].filter(([, v]) => v) as [string, string][])}`);
  }
  return (
    <motion.form key="tim-nhanh" onSubmit={submit} role="search" aria-label="Tìm nhanh" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.9 }} className={`hidden h-11 shrink-0 items-center rounded-full bg-foam pr-1 pl-4 text-sm shadow-[inset_0_1px_3px_rgb(0_74_82/0.2)] ${wide ? 'xl:flex' : 'lg:flex'}`}>
      <Select label="Nơi đến" hideLabel name="city" field="h-11 w-40 font-medium rounded-full" options={[{ value: '', label: 'Đi đâu cũng được' }, ...CITIES.map((c) => ({ value: c, label: c }))]} />
      <span className="mx-2 h-5 w-px bg-cadet" />
      <input name="guests" type="number" min={1} max={60} inputMode="numeric" aria-label="Số khách" placeholder="Mấy người?" className="h-full w-24 bg-transparent placeholder:text-mute" />
      <button aria-label="Tìm nhà" className="grid size-9 place-items-center rounded-full bg-go text-night hover:bg-go-dark"><svg viewBox="0 0 24 24" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5" /><path d="m15.5 15.5 5 5" /></svg></button>
    </motion.form>
  );
}

export function Header() {
  const { user, setUser } = useSession();
  const router = useRouter();
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [away, setAway] = useState(false); // đã cuộn khỏi đầu trang
  const [past, setPast] = useState(false); // đã cuộn qua ô tìm nhà ở trang chủ
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const home = path === '/';
  const quick = path !== '/tim' && (!home || past);

  useEffect(() => {
    const check = () => { setAway(scrollY > 24); setPast(scrollY > 460); };
    check();
    addEventListener('scroll', check, { passive: true });
    return () => removeEventListener('scroll', check);
  }, []);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: Event) => { if (!menu.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('focusin', outside); document.removeEventListener('keydown', key); };
  }, [open]);

  async function logout() {
    await api('/auth/logout', { method: 'POST' });
    setOpen(false);
    setUser(null);
    router.push('/');
  }

  const main: [string, string][] = [
    ['Tìm nhà', '/tim'],
    ...(user ? [['Đơn của tôi', '/bookings']] : [['Có bể bơi', '/tim?amenities=pool'], ['Hướng biển', '/tim?amenities=sea_view']]) as [string, string][],
    ...(user?.role === 'HOST' ? [['Nhà cho thuê', '/host']] : user?.role === 'ADMIN' ? [['Quản trị', '/admin']] : user === null ? [['Cho thuê nhà', '/register']] : []) as [string, string][],
  ];
  const on = (href: string) => path === href || (href.length > 4 && !href.includes('?') && path.startsWith(href + '/'));
  const entry = 'flex min-h-11 w-full items-center rounded-xl px-3 text-left font-medium hover:bg-foam aria-[current=page]:bg-pale aria-[current=page]:font-bold';

  return (
    <MotionConfig reducedMotion="user" transition={{ type: 'spring', duration: 0.45, bounce: 0.15 }}>
      <Promo />
      <header className={`shell sticky top-0 z-30 h-17 transition-colors duration-200 ${home ? '-mb-17' : ''} ${path === '/tim' ? 'lg:strip' : ''}`}>
        <nav aria-label="Chính" className={`mt-2 flex h-14 items-center justify-between gap-3 rounded-full bg-card whitespace-nowrap pr-1.5 pl-4 transition-shadow duration-200 sm:pl-5 ${away ? 'shadow-high' : 'shadow-low'}`}>
          <Link href="/" className="shrink-0 rounded-full"><Logo className="max-sm:text-[1.35rem]" /></Link>
          <ul className="mr-auto hidden items-center md:flex lg:ml-3">
            {main.map(([text, href]) => <li key={href} className={href.includes('?') ? (quick ? 'hidden' : 'max-lg:hidden') : ''}><Link href={href} aria-current={on(href) ? 'page' : undefined} className="relative flex min-h-11 items-center px-3 font-medium hover:text-sea xl:px-3.5 aria-[current=page]:font-bold">{on(href) && <motion.span layoutId="muc-dang-mo" className="absolute inset-x-0 inset-y-1 rounded-full bg-pale" />}<span className="relative">{text}</span></Link></li>)}
          </ul>
          <AnimatePresence initial={false}>{quick && <QuickSearch wide={!!user} />}</AnimatePresence>
          <ThemeToggle />
          <div ref={menu} className="-ml-2 relative flex shrink-0 items-center gap-1.5">
            {user === null && <><Link href="/login" aria-current={path === '/login' ? 'page' : undefined} className="flex min-h-11 items-center rounded-full px-3 font-medium hover:bg-foam max-sm:hidden aria-[current=page]:font-bold">Đăng nhập</Link><Link href="/register" className="btn max-md:hidden">Đăng ký</Link></>}
            {user === undefined && <span className="h-11 w-24 max-sm:w-11" />}
            {user !== undefined && <button ref={trigger} type="button" aria-expanded={open} aria-controls="menu-tai-khoan" aria-label={user ? `Tài khoản ${user.fullName}` : 'Mở menu'} onClick={() => setOpen(!open)} className={`flex h-11 items-center gap-2 rounded-full bg-foam hover:bg-pale ${user ? 'p-1 sm:pr-3' : 'w-11 justify-center md:hidden'}`}>
              {user ? <><span aria-hidden="true" className="grid size-9 place-items-center rounded-full bg-act font-display text-lg font-bold text-on-act">{user.fullName.trim().split(/\s+/).at(-1)![0]}</span><span className="max-w-28 truncate text-sm font-semibold max-sm:hidden">{user.fullName}</span></>
                : <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">{open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 8c2.7-2.5 5.3-2.5 8 0s5.3 2.5 8 0M4 16c2.7-2.5 5.3-2.5 8 0s5.3 2.5 8 0" />}</svg>}
            </button>}
            <AnimatePresence>
              {open && <motion.div id="menu-tai-khoan" initial={{ opacity: 0, y: -8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8, scale: 0.96 }} transition={{ duration: 0.16 }} className="absolute top-[calc(100%+.75rem)] right-0 w-64 origin-top-right rounded-3xl bg-card p-2 shadow-high">
                {user && <p className="mb-1 border-b border-line px-3 pt-1 pb-2"><b className="block truncate">{user.fullName}</b><span className="text-sm text-mute">{ROLE[user.role]}</span></p>}
                {main.map(([text, href]) => <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={on(href) ? 'page' : undefined} className={`${entry} md:hidden`}>{text}</Link>)}
                {user?.role === 'HOST' && <Link href="/host/properties/new" className={entry}>Đăng căn mới</Link>}
                {user ? <button type="button" onClick={logout} className={entry}>Đăng xuất</button> : <><Link href="/login" className={entry}>Đăng nhập</Link><Link href="/register" className="btn mt-1 w-full">Đăng ký</Link></>}
              </motion.div>}
            </AnimatePresence>
          </div>
        </nav>
      </header>
    </MotionConfig>
  );
}
