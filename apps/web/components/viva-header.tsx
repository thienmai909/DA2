'use client';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useCompare } from '@/lib/compare';
import { PROMOS } from '@/lib/site';
import { isOn, ROLE, useAccountMenu } from './header';
import { Logo } from './logo';
import { useStill } from './motion';
import { ThemeToggle } from './theme';

/** Dải xanh than trên cùng: điều khách được hưởng ở bên trái, lối vào khu vực riêng ở bên phải */
function Strip({ area }: { area: [string, string] }) {
  const [at, setAt] = useState(0);
  const [hold, setHold] = useState(false);
  const still = useStill();
  useEffect(() => {
    if (hold || still || PROMOS.length < 2 || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => { if (!document.hidden) setAt((i) => (i + 1) % PROMOS.length); }, 6000);
    return () => clearInterval(timer);
  }, [hold, still]);
  const promo = PROMOS[at];
  return (
    <div className="shell bg-abyss text-white">
      <div className="flex h-11 items-center justify-between gap-6 text-sm md:h-9.5">
        <div className="relative h-full min-w-0 flex-1 overflow-hidden" onPointerEnter={() => setHold(true)} onPointerLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
          <AnimatePresence initial={false}>
            {promo && <motion.div key={at} initial={{ y: '100%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-100%', opacity: 0 }} transition={{ duration: 0.4, ease: [0.2, 0.8, 0.2, 1] }} className="absolute inset-0"><Link href={promo.href} className="flex h-full items-center transition-colors hover:text-go"><span className="truncate"><span className="sm:hidden">{promo.short}</span><span className="max-sm:hidden">{promo.text}</span></span></Link></motion.div>}
          </AnimatePresence>
        </div>
        <Link href={area[1]} className="flex h-full shrink-0 items-center rounded-lg px-3 font-bold transition-colors hover:text-go max-md:hidden">{area[0]}</Link>
      </div>
    </div>
  );
}

export function VivaHeader({ path, focus }: { path: string; /** Trang đơn và trang thanh toán: không hiện dải ưu đãi */ focus?: boolean }) {
  const { user, open, setOpen, menu, trigger, logout } = useAccountMenu(path);
  const compared = useCompare().length;
  const area: [string, string] = user?.role === 'HOST' ? ['Nhà cho thuê', '/host'] : user?.role === 'ADMIN' ? ['Quản trị', '/admin'] : ['Cho thuê nhà của bạn', '/register'];
  const main: [string, string][] = [['Trang chủ', '/'], ['Tìm nhà', '/tim'], ['So sánh', '/so-sanh'], ['Đơn của tôi', '/bookings']];
  const count = (href: string) => href === '/so-sanh' && compared > 0 && <span className="ml-1.5 grid min-w-5.5 place-items-center rounded-full bg-act px-1.5 text-sm leading-5.5 font-bold text-white">{compared}</span>;
  const entry = 'flex min-h-12 w-full items-center rounded-xl px-3 text-left hover:bg-foam active:bg-pale aria-[current=page]:bg-pale aria-[current=page]:font-bold';
  return (
    <MotionConfig reducedMotion="user" transition={{ type: 'spring', duration: 0.4, bounce: 0.1 }}>
      {!focus && <Strip area={area} />}
      <header className="shell sticky top-0 z-30 border-b border-line bg-(--head) backdrop-blur-md">
        <nav aria-label="Chính" className="flex h-16 items-center gap-2 whitespace-nowrap md:h-17.5">
          <Link href="/" className="mr-auto flex h-12 shrink-0 items-center rounded-lg"><Logo className="text-(--logo-name) sm:text-[1.75rem]" /></Link>
          <ul className="hidden items-center gap-1 md:flex lg:gap-2">
            {main.map(([text, href]) => <li key={href}><Link href={href} aria-current={isOn(path, href) ? 'page' : undefined} className="relative flex min-h-12 items-center px-2.5 font-bold transition-colors hover:text-sea aria-[current=page]:text-sea lg:px-3">{text}{count(href)}{isOn(path, href) && <motion.span layoutId="muc-dang-mo" className="absolute inset-x-2.5 bottom-1 h-0.5 rounded-full bg-sea lg:inset-x-3" />}</Link></li>)}
          </ul>
          <ThemeToggle />
          <div ref={menu} className="relative flex shrink-0 items-center gap-1.5">
            {user === null && <Link href="/login" aria-current={/^\/(login|register)$/.test(path) ? 'page' : undefined} className="btn max-md:hidden">Đăng nhập</Link>}
            {user === undefined && <span className="h-11 w-11" />}
            {user !== undefined && <button ref={trigger} type="button" aria-expanded={open} aria-controls="menu-tai-khoan" aria-label={user ? `Tài khoản ${user.fullName}` : 'Mở menu'} onClick={() => setOpen(!open)} className={`grid size-11 place-items-center rounded-xl hover:bg-foam ${user ? '' : 'md:hidden'}`}>
              {user ? <span aria-hidden="true" className="grid size-10 place-items-center rounded-xl bg-act text-xl font-bold uppercase text-on-act">{user.fullName.trim().split(/\s+/).at(-1)![0]}</span>
                : <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">{open ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}</svg>}
            </button>}
            <AnimatePresence>
              {open && <motion.div id="menu-tai-khoan" initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.16 }} className="absolute top-[calc(100%+.75rem)] right-0 w-72 rounded-2xl border border-line bg-card p-2 shadow-high">
                {user && <p className="mb-1 border-b border-line px-3 pt-1 pb-2"><b className="block truncate">{user.fullName}</b><span className="text-sm text-mute">{ROLE[user.role]}</span></p>}
                {main.map(([text, href]) => <Link key={href} href={href} onClick={() => setOpen(false)} aria-current={isOn(path, href) ? 'page' : undefined} className={`${entry} md:hidden`}>{text}{count(href)}</Link>)}
                <Link href={area[1]} onClick={() => setOpen(false)} className={`${entry} ${user ? '' : 'md:hidden'}`}>{area[0]}</Link>
                {user?.role === 'HOST' && <Link href="/host/properties/new" className={entry}>Đăng căn mới</Link>}
                {user ? <button type="button" onClick={logout} className={entry}>Đăng xuất</button> : <div className="mt-1 grid grid-cols-2 gap-2 border-t border-line pt-2"><Link href="/login" onClick={() => setOpen(false)} className="btn">Đăng nhập</Link><Link href="/register" onClick={() => setOpen(false)} className="btn-quiet">Đăng ký</Link></div>}
              </motion.div>}
            </AnimatePresence>
          </div>
        </nav>
      </header>
    </MotionConfig>
  );
}
