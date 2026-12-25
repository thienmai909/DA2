'use client';
import { motion, useScroll, useTransform } from 'motion/react';
import { type CSSProperties, useEffect, useRef, useState } from 'react';

/* Hai nhịp sóng giống hệt nhau nằm cạnh nhau: trôi đúng một nhịp rồi lặp lại nên không thấy chỗ nối */
const wave = (mid: number, high: number) => `M0 ${mid}Q360 ${mid - high} 720 ${mid}T1440 ${mid}T2160 ${mid}T2880 ${mid}V120H0Z`;

function Wave({ color, opacity = 1, seconds, mid, high, back, className = '' }: { color: string; opacity?: number; seconds: number; mid: number; high: number; back?: boolean; className?: string }) {
  return <svg viewBox="0 0 2880 120" preserveAspectRatio="none" className={`drift wave ${className}`} style={{ '--t': `${seconds}s`, animationDirection: back ? 'reverse' : undefined } as CSSProperties}><path d={wave(mid, high)} fill={color} opacity={opacity} /></svg>;
}

/** [trái %, cỡ px, giây, trễ] Ba bọt đầu hiện trên điện thoại, đủ sáu trên màn hình lớn */
const BUBBLES = [[8, 14, 15, -3], [46, 9, 12, -8], [82, 18, 18, -12], [24, 10, 14, -10], [64, 13, 17, -5], [93, 8, 13, -1]] as const;

/** Lớp trang trí chuyển động nằm sau nội dung. Khuất màn hình thì dừng để đỡ tốn pin. */
function Layer({ children, className }: { children: React.ReactNode; className: string }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = box.current!;
    const watch = new IntersectionObserver(([e]) => el.toggleAttribute('data-off', !e!.isIntersecting));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  return <div ref={box} aria-hidden="true" className={`pointer-events-none absolute overflow-hidden ${className}`}>{children}</div>;
}
const Bubbles = () => BUBBLES.map(([left, size, t, delay], i) => <span key={left} className={`drift bubble ${i > 2 ? 'max-sm:hidden' : ''}`} style={{ left: `${left}%`, width: size, height: size, '--t': `${t}s`, animationDelay: `${delay}s` } as CSSProperties} />);

/** Mặt nước sáng: đầu trang chủ, trang đăng nhập */
export function Surface() {
  return (
    <Layer className="bleed inset-0">
      <span className="drift glow -top-1/3 -left-[10%] w-[max(60vw,26rem)]" style={{ '--c': '#c4fff6', '--t': '19s' } as CSSProperties} />
      <span className="drift glow top-[5%] right-[-8%] w-[max(50vw,22rem)] max-sm:hidden" style={{ '--c': '#8dfbe0', '--t': '26s', animationDirection: 'alternate-reverse' } as CSSProperties} />
      <Bubbles />
      <div className="swell absolute inset-0">
      <Wave color="#8ef3ea" opacity={0.4} seconds={38} mid={46} high={30} back className="h-44 max-sm:hidden sm:h-60" />
      <Wave color="#00a3a8" opacity={0.4} seconds={27} mid={52} high={34} className="h-36 sm:h-48" />
      <Wave color="#00727a" opacity={0.55} seconds={18} mid={56} high={26} back className="h-20 sm:h-28" />
      </div>
    </Layer>
  );
}

/** Vùng nước sâu, có mép sóng nhô lên khỏi khối */
export function Deep() {
  return (
    <>
      <Layer className="bleed inset-x-0 bottom-[calc(100%-1px)] h-16 sm:h-24">
        <div className="surge absolute inset-0">
        <Wave color="var(--color-sea)" opacity={0.45} seconds={30} mid={48} high={40} back className="h-full" />
        <Wave color="var(--color-deep)" seconds={21} mid={74} high={36} className="h-full" />
        </div>
      </Layer>
      <Layer className="bleed inset-0">
        <span className="drift glow top-6 right-0 w-[28rem]" style={{ '--c': '#00868b', '--t': '23s' } as CSSProperties} />
        <Bubbles />
      </Layer>
    </>
  );
}

/** Mép sóng của chân trang, có ở mọi trang */
export function FooterWaves() {
  return (
    <Layer className="bleed inset-x-0 bottom-[calc(100%-1px)] h-12 sm:h-16">
      <div className="surge absolute inset-0">
        <Wave color="var(--color-sea)" opacity={0.4} seconds={26} mid={50} high={40} back className="h-full" />
        <Wave color="var(--color-abyss)" seconds={19} mid={76} high={36} className="h-full" />
      </div>
    </Layer>
  );
}

/** Nền nhạt đứng sau mọi trang: sóng trôi chậm sát đáy màn hình, dâng lên và đậm dần khi cuộn xuống */
export function Backdrop() {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 -z-10 overflow-hidden">
      <div className="deepen absolute inset-0 bg-[#d0f1f1] opacity-0" />
      <div className="sink absolute inset-0">
      <span className="drift glow -top-[15%] -right-[20%] w-[max(60vw,28rem)]" style={{ '--c': '#b5f3ef', '--t': '28s' } as CSSProperties} />
      <span className="drift glow -bottom-[20%] -left-[20%] w-[max(55vw,26rem)]" style={{ '--c': '#c2f7e4', '--t': '34s', animationDirection: 'alternate-reverse' } as CSSProperties} />
      </div>
      <div className="swell absolute inset-0">
        <Wave color="#a4ecea" opacity={0.55} seconds={40} mid={50} high={34} back className="h-44 max-sm:hidden sm:h-64" />
        <Wave color="#8fe3e2" opacity={0.5} seconds={29} mid={58} high={30} className="h-32 sm:h-40" />
      </div>
    </div>
  );
}

/** Vạch nước chạy ngang mép trên theo vị trí cuộn, thay cho thanh cuộn đã ẩn */
export function Waterline() {
  const { scrollYProgress } = useScroll();
  const scaleX = useTransform(scrollYProgress, (p) => (typeof window !== 'undefined' && document.documentElement.scrollHeight > innerHeight + 1 ? p : 0));
  return <motion.div aria-hidden="true" style={{ scaleX }} className="pointer-events-none fixed inset-x-0 top-0 z-50 h-1 origin-left bg-linear-to-r from-aqua to-sea" />;
}

/** Nút tắt chuyển động của nền và khi cuộn, nhớ lựa chọn cho lần sau */
export function MotionToggle() {
  const [still, setStill] = useState(false);
  useEffect(() => setStill(document.documentElement.hasAttribute('data-still')), []);
  function flip() {
    try { localStorage.setItem('nen-dong', still ? 'bat' : 'tat'); } catch { /* vẫn đổi được cho lần xem này */ }
    document.documentElement.toggleAttribute('data-still', !still);
    setStill(!still);
  }
  return <button type="button" className="min-h-11 hover:underline motion-reduce:hidden" onClick={flip}>{still ? 'Bật chuyển động' : 'Tắt chuyển động'}</button>;
}
