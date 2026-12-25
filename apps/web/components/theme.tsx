'use client';
import { useEffect } from 'react';
import { THEME_KEY as KEY } from '@/lib/theme';

/** Nút đổi giao diện sáng và tối. Hai hình cùng có sẵn, CSS chọn hình hiện, nên không nháy khi tải trang. */
export function ThemeToggle() {
  useEffect(() => {
    // Chưa chọn tay thì đi theo máy, kể cả khi máy tự đổi lúc tối
    const system = matchMedia('(prefers-color-scheme: dark)');
    const follow = () => { try { if (localStorage.getItem(KEY)) return; } catch { /* không đọc được thì cứ theo máy */ } document.documentElement.dataset.theme = system.matches ? 'dark' : 'light'; };
    system.addEventListener('change', follow);
    return () => system.removeEventListener('change', follow);
  }, []);
  function flip() {
    const root = document.documentElement;
    const change = () => {
      const dark = root.dataset.theme !== 'dark';
      root.dataset.theme = dark ? 'dark' : 'light';
      try { localStorage.setItem(KEY, dark ? 'toi' : 'sang'); } catch { /* vẫn đổi được cho lần xem này */ }
    };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(change);
    else change();
  }
  return (
    <button type="button" onClick={flip} aria-label="Đổi giao diện sáng hoặc tối" title="Đổi giao diện sáng hoặc tối" className="grid size-11 shrink-0 max-md:ml-auto place-items-center rounded-full hover:bg-foam">
      <svg viewBox="0 0 24 24" className="theme-moon size-5.5" fill="currentColor" aria-hidden="true"><path d="M20.4 14.6A8.6 8.6 0 0 1 9.4 3.6a.6.6 0 0 0-.8-.7 9.6 9.6 0 1 0 12.5 12.5.6.6 0 0 0-.7-.8Z" /></svg>
      <svg viewBox="0 0 24 24" className="theme-sun size-5.5" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="currentColor" /><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4" /></svg>
    </button>
  );
}
