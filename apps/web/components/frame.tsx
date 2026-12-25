'use client';
import { usePathname, useSearchParams } from 'next/navigation';
import { type ReactNode, Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { Footer } from './footer';
import { Header } from './header';
import { Backdrop, Waterline } from './motion-bg';
import { Valid } from './valid';

/**
 * Bấm liên kết thì trang mở ra luôn ở đầu, kể cả khi bấm lại liên kết của trang đang xem.
 * Next.js tự bỏ qua việc này khi trang mới dùng lại trang cũ hoặc có phần tử dính ở trên, nên trang tìm kiếm từng mở ra ở lưng chừng.
 * Không đụng tới: nút quay lại (trình duyệt trả về chỗ cũ), liên kết tới một phần của trang (#...), và việc đổi bộ lọc tại chỗ.
 */
function OpenAtTop() {
  const path = usePathname();
  const url = `${path}?${useSearchParams()}`;
  const cause = useRef<'link' | 'back' | ''>('');
  const last = useRef(path);
  useEffect(() => {
    // Nghe ở pha đi xuống vì Next.js chặn hành vi mặc định của liên kết trước khi sự kiện nổi lên tới document
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.('a');
      if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || a.origin !== location.origin || a.hash || a.download || (a.target && a.target !== '_self')) return;
      if (a.pathname + a.search === location.pathname + location.search) scrollTo(0, 0);
      else cause.current = 'link';
    };
    const back = () => { cause.current = 'back'; };
    document.addEventListener('click', click, true);
    addEventListener('popstate', back);
    return () => { document.removeEventListener('click', click, true); removeEventListener('popstate', back); };
  }, []);
  // Chạy trước khi trình duyệt vẽ trang mới nên không thấy trang nhảy
  useLayoutEffect(() => {
    const why = cause.current;
    if (!location.hash && (why === 'link' || (why === '' && last.current !== path))) scrollTo(0, 0);
    cause.current = '';
    last.current = path;
  }, [url, path]);
  return null;
}

/** Khung chung của mọi trang. Trang quản trị và trang chủ nhà dùng nền phẳng, không chạy hiệu ứng nào (data-calm). */
export function Frame({ children, missing }: { children: ReactNode; /** Trang không tìm thấy được dựng sẵn khi chưa biết địa chỉ, nên phải vẽ giống nhau ở mọi địa chỉ */ missing?: boolean }) {
  const real = usePathname();
  const path = missing ? '/khong-tim-thay' : real;
  const calm = /^\/(admin|host)(\/|$)/.test(path);
  return (
    <div className="flex min-h-dvh flex-col" data-calm={calm ? '' : undefined}>
      <Suspense><OpenAtTop /></Suspense>
      <Valid />
      <Backdrop path={path} calm={calm} />
      {!calm && <Waterline />}
      <Header path={path} />
      <main className="shell flex-1 pb-20 has-[>.depths:last-child]:pb-0">{children}</main>
      <Footer calm={calm} />
    </div>
  );
}
