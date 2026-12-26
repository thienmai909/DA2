'use client';
import { type ReactNode, useEffect, useRef, useState } from 'react';

/** Chỉ dựng khi sắp cuộn tới, để trang mở nhanh và không tải nền bản đồ thừa */
export function WhenNear({ className, children }: { className: string; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const o = new IntersectionObserver(([e]) => { if (e!.isIntersecting) { setNear(true); o.disconnect(); } }, { rootMargin: '300px' });
    o.observe(box.current!);
    return () => o.disconnect();
  }, []);
  return <div ref={box} className={className}>{near ? children : <div className="wait size-full" />}</div>;
}
