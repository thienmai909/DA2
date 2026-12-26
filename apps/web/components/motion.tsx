'use client';
import { motion, useScroll, useTransform } from 'motion/react';
import { useSyncExternalStore } from 'react';

/** Vạch mảnh chạy ngang mép trên theo vị trí cuộn, thay cho thanh cuộn đã ẩn */
export function Waterline() {
  const { scrollYProgress } = useScroll();
  const scaleX = useTransform(scrollYProgress, (p) => (typeof window !== 'undefined' && document.documentElement.scrollHeight > innerHeight + 1 ? p : 0));
  return <motion.div aria-hidden="true" style={{ scaleX }} className="pointer-events-none fixed inset-x-0 top-0 z-50 h-1 origin-left bg-linear-to-r from-turquoise to-act" />;
}

/** Khách có đang tắt chuyển động không, nhớ lựa chọn cho lần sau. Đoạn mã ở app/layout.tsx đặt data-still trước khi trang vẽ. */
const watchers = new Set<() => void>();
export const useStill = () => useSyncExternalStore((f) => { watchers.add(f); return () => { watchers.delete(f); }; }, () => document.documentElement.hasAttribute('data-still'), () => false);
export function setStill(still: boolean) {
  try { localStorage.setItem('nen-dong', still ? 'tat' : 'bat'); } catch { /* vẫn đổi được cho lần xem này */ }
  document.documentElement.toggleAttribute('data-still', still);
  for (const f of watchers) f();
}
