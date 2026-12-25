'use client';
import { motion, useScroll, useTransform } from 'motion/react';
import { type CSSProperties, useEffect, useLayoutEffect, useRef, useState } from 'react';

/* Hai nhịp sóng giống hệt nhau nằm cạnh nhau: trôi đúng một nhịp rồi lặp lại nên không thấy chỗ nối */
const wave = (mid: number, high: number) => `M0 ${mid}Q360 ${mid - high} 720 ${mid}T1440 ${mid}T2160 ${mid}T2880 ${mid}V120H0Z`;

function Wave({ color, opacity = 1, seconds, mid, high, back, className = '', style }: { color: string; opacity?: number; seconds: number; mid: number; high: number; back?: boolean; className?: string; style?: CSSProperties }) {
  return <svg viewBox="0 0 2880 120" preserveAspectRatio="none" className={`drift wave ${className}`} style={{ '--t': `${seconds}s`, animationDirection: back ? 'reverse' : undefined, ...style } as CSSProperties}><path d={wave(mid, high)} fill={color} opacity={opacity} /></svg>;
}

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
/** [trái %, cỡ px, giây, trễ] Ba bọt đầu hiện trên điện thoại, đủ sáu trên màn hình lớn */
const BUBBLES = [[8, 14, 15, -3], [46, 9, 12, -8], [82, 18, 18, -12], [24, 10, 14, -10], [64, 13, 17, -5], [93, 8, 13, -1]] as const;
const Bubbles = () => BUBBLES.map(([left, size, t, delay], i) => <span key={left} className={`drift bubble ${i > 2 ? 'max-sm:hidden' : ''}`} style={{ left: `${left}%`, width: size, height: size, '--t': `${t}s`, animationDelay: `${delay}s` } as CSSProperties} />);

/** Vùng nước sâu, có mép sóng nhô lên khỏi khối */
export function Deep() {
  return (
    <>
      <Layer className="bleed inset-x-0 bottom-[calc(100%-1px)] h-16 sm:h-24">
        <div className="surge absolute inset-0">
          <Wave color="var(--w-deep-edge)" opacity={0.45} seconds={30} mid={48} high={40} back className="h-full" />
          <Wave color="var(--color-deep)" seconds={21} mid={74} high={36} className="h-full" />
        </div>
      </Layer>
      <Layer className="bleed inset-0">
        <span className="drift glow top-6 right-0 w-[28rem]" style={{ '--c': 'var(--w-deep-glow)', '--t': '23s' } as CSSProperties} />
        <Bubbles />
      </Layer>
    </>
  );
}

/** Mép sóng và lòng biển của chân trang: chặng cuối của hành trình, có ở mọi trang */
export function FooterWaves() {
  return (
    <>
      <Layer className="bleed inset-x-0 bottom-[calc(100%-1px)] h-12 sm:h-16">
        <div className="surge absolute inset-0">
          <Wave color="var(--w-deep-edge)" opacity={0.4} seconds={26} mid={50} high={40} back className="h-full" />
          <Wave color="var(--color-abyss)" seconds={19} mid={76} high={36} className="h-full" />
        </div>
      </Layer>
      <Layer className="bleed inset-x-0 bottom-0 h-40">
        <svg viewBox="0 0 1440 160" preserveAspectRatio="xMidYMax slice" className="absolute inset-0 size-full" fill="var(--w-seabed)">
          <path d="M0 128Q240 92 520 122T1000 116T1440 104V160H0Z" />
          <path d="M96 130c-22-26 12-42-6-76 32 24 6 48 24 76ZM126 130c-8-18 14-30 8-54 22 22 4 38 10 54ZM1310 116c-20-30 16-50-4-88 36 28 6 58 24 88ZM1344 114c-6-20 18-32 12-58 24 24 4 42 8 58ZM770 124c-10-16 10-26 2-46 20 18 4 32 12 46Z" />
          <g fill="none" stroke="var(--w-seabed)" strokeWidth="9" strokeLinecap="round"><path d="M1180 122V84M1180 104l-22-20M1180 96l20-24M360 116V82M360 100l-18-18M360 94l18-20" /></g>
        </svg>
      </Layer>
    </>
  );
}

// ---- Hành trình từ núi ra biển ----
const W = 1440;
type Hill = (x: number) => number;
const hill = (base: number, a: number, b: number, shift: number): Hill => (x) => base + a * Math.sin(x / 210 + shift) + b * Math.sin(x / 95 + shift * 2);
const land = (f: Hill, bottom = 400) => `M0 ${bottom}V${f(0).toFixed(1)}${Array.from({ length: 48 }, (_, i) => `L${(i + 1) * 30} ${f((i + 1) * 30).toFixed(1)}`).join('')}V${bottom}Z`;
/** Một cây thông hai tầng, gốc nằm trên sườn đồi */
const pine = (x: number, y: number, h: number) => `M${x} ${(y - h).toFixed(1)}l${(h * 0.2).toFixed(1)} ${(h * 0.45).toFixed(1)}h${(-h * 0.08).toFixed(1)}l${(h * 0.16).toFixed(1)} ${(h * 0.58).toFixed(1)}h${(-h * 0.56).toFixed(1)}l${(h * 0.16).toFixed(1)} ${(-h * 0.58).toFixed(1)}h${(-h * 0.08).toFixed(1)}z`;
/** Rải cây không đều nhưng luôn giống nhau, để máy chủ và trình duyệt vẽ ra cùng một hình */
const forest = (f: Hill, gap: number, tall: number) => Array.from({ length: Math.floor(W / gap) }, (_, i) => { const n = Math.abs(Math.sin(i * 12.9) * 43.7) % 1; const x = Math.round(i * gap + n * gap * 0.7); return n > 0.82 ? '' : pine(x, f(x) + 6, tall * (0.62 + n * 0.6)); }).join('');
const A = hill(150, 34, 12, 0.6), B = hill(130, 30, 16, 2.4), C = hill(120, 38, 10, 4.1);
const SCENE = { a: land(A), aTrees: forest(A, 34, 92), b: land(B), bTrees: forest(B, 46, 120), c: land(C), cTrees: forest(C, 74, 150) };

const Land = ({ top, height, box = '0 0 1440 400', children }: { top: number; height: number; box?: string; children: React.ReactNode }) => <svg viewBox={box} preserveAspectRatio="none" className="land" style={{ top: `${top}vh`, height: `${height}vh` }}>{children}</svg>;
const Cloud = ({ top, left, size, t }: { top: number; left: number; size: number; t: number }) => <svg viewBox="0 0 220 70" className="drift cloud" style={{ top: `${top}vh`, left: `${left}%`, width: size, '--t': `${t}s` } as CSSProperties}><path d="M28 66a24 24 0 0 1 2-48 34 34 0 0 1 62-6 28 28 0 0 1 44 8 24 24 0 0 1 40 6 20 20 0 0 1 14 40Z" fill="var(--w-cloud)" /></svg>;
const STARS = Array.from({ length: 46 }, (_, i) => [(Math.abs(Math.sin(i * 7.3) * 91.7) % 1) * 100, (Math.abs(Math.sin(i * 3.1) * 57.3) % 1) * 74, i % 7 === 0 ? 3 : 2] as const);
const FIREFLIES = [[12, 128, 7], [31, 150, 9], [58, 134, 8], [77, 158, 11], [90, 140, 10], [44, 170, 12]] as const;

/** Mỗi trang đứng cố định ở một chặng [từ, đến], 0 là đỉnh núi và 1 là biển. Không đo chiều cao trang, nên nền không trôi khi nội dung đang tải. */
const STAGES: [RegExp, number, number][] = [[/^\/$/, 0, 1], [/^\/tim/, 0, 0.8], [/^\/properties/, 0.36, 0.8], [/^\/(login|register)/, 0.74, 0.82], [/./, 0.5, 0.7]];

/**
 * Nền của mọi trang: một khung cảnh cao gấp hơn ba lần màn hình, cuộn từ đỉnh núi, qua rừng thông, dọc con suối rồi ra biển.
 * Trang chủ đi hết hành trình. Trang khác đi một đoạn, với tốc độ bằng nửa tay cuộn.
 * Khi vị trí cuộn nhảy xa trong một lần (đổi trang, nút quay lại, phím Home), cảnh mới hiện dần tại chỗ thay vì kéo ngược cả hành trình.
 */
export function Backdrop({ path, calm }: { path: string; /** Nền phẳng, đứng yên cho trang quản trị và trang chủ nhà, nơi người dùng thao tác lâu */ calm?: boolean }) {
  const world = useRef<HTMLDivElement>(null);
  const [, from, to] = STAGES.find(([p]) => p.test(path))!;
  const last = useRef(from);
  const fade = () => { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) world.current?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease-out' }); };
  useLayoutEffect(() => {
    if (last.current !== from) fade();
    last.current = from;
  }, [from]);
  useEffect(() => {
    let y = scrollY;
    const check = () => { if (Math.abs(scrollY - y) > innerHeight * 0.7) fade(); y = scrollY; };
    addEventListener('scroll', check, { passive: true });
    return () => removeEventListener('scroll', check);
  }, []);
  // Trình duyệt chưa có animation-timeline (Firefox, Safari cũ): dời cảnh bằng JavaScript, cùng công thức với .camera trong globals.css
  useEffect(() => {
    if (calm || CSS.supports('animation-timeline', 'scroll()')) return;
    const root = document.documentElement, reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const move = () => {
      frame = 0;
      const span = path === '/' ? root.scrollHeight - innerHeight : (to - from) * 4.8 * innerHeight;
      const gone = reduced.matches || root.hasAttribute('data-still') || span <= 0 ? 0 : Math.min(1, Math.max(0, scrollY / span));
      world.current?.querySelectorAll<HTMLElement>('.camera').forEach((el) => { el.style.translate = `0 calc(var(--go) * ${-(from + (to - from) * gone).toFixed(4)})`; });
    };
    const next = () => { frame ||= requestAnimationFrame(move); };
    move();
    addEventListener('scroll', next, { passive: true });
    addEventListener('resize', next);
    return () => { removeEventListener('scroll', next); removeEventListener('resize', next); cancelAnimationFrame(frame); };
  }, [path, from, to, calm]);
  if (calm) return null;
  return (
    <div ref={world} aria-hidden="true" className="world pointer-events-none fixed inset-0 -z-10 overflow-hidden" style={{ '--from-stage': from, '--to-stage': to, '--span': path === '/' ? '100%' : `${(to - from) * 480}vh` } as CSSProperties}>
      <div className="camera absolute inset-x-0 top-0 h-dvh" style={{ '--go': '90vh' } as CSSProperties}>
        <div className="night absolute inset-0">{STARS.map(([x, y, s], i) => <i key={i} className={i % 5 === 0 ? 'drift twinkle' : ''} style={{ left: `${x.toFixed(2)}%`, top: `${y.toFixed(2)}vh`, width: s, height: s, '--t': `${3 + (i % 4)}s` } as CSSProperties} />)}</div>
        <span className="sun" />
        <Cloud top={14} left={6} size={210} t={52} />
        <Cloud top={30} left={64} size={280} t={70} />
        <Cloud top={52} left={30} size={170} t={60} />
        <Land top={38} height={95} box="0 0 1440 600">
          <path d="M0 330L130 210 230 290 400 90 520 230 610 170 760 330 900 130 1010 250 1130 60 1290 260 1440 150V600H0Z" fill="var(--w-peak)" />
          <path d="M400 90L340.5 160 368 143 388 168 412 146 436 170 460 160ZM1130 60L1083 135 1108 118 1130 142 1150 120 1168 144 1190 135ZM900 130L858 190 882 174 902 194 924 174 955 190Z" fill="var(--w-snow)" />
        </Land>
      </div>
      <div className="camera absolute inset-x-0 top-0 h-[340vh]" style={{ '--go': '240vh' } as CSSProperties}>
        <div className="ground absolute inset-x-0 top-[130vh] bottom-0" />
        <Land top={62} height={80}><path d="M0 200C180 60 300 80 460 190S760 320 900 170 1240 30 1440 180V400H0Z" fill="var(--w-ridge)" /></Land>
        <Land top={92} height={60}><path d={SCENE.aTrees} fill="var(--w-pine-a)" /><path d={SCENE.a} fill="var(--w-hill-a)" /></Land>
        <Land top={124} height={62}><path d={SCENE.bTrees} fill="var(--w-pine-b)" /><path d={SCENE.b} fill="var(--w-hill-b)" /></Land>
        <Land top={166} height={64}><path d={SCENE.cTrees} fill="var(--w-pine-c)" /><path d={SCENE.c} fill="var(--w-hill-c)" /></Land>
        {/* Suối bắt nguồn từ sườn đồi, rộng dần thành sông rồi hòa vào biển */}
        <Land top={146} height={112} box="0 0 1440 1000"><path d="M1036 14C1060 90 1020 130 1074 205 1140 320 700 380 610 520 540 640 900 700 980 1000H560C560 820 360 690 420 520 480 350 990 320 1012 225 1018 130 1052 90 1030 14Z" fill="var(--w-river)" /></Land>
        <div className="night absolute inset-0">{FIREFLIES.map(([x, y, t]) => <i key={x} className="drift firefly" style={{ left: `${x}%`, top: `${y}vh`, '--t': `${t}s` } as CSSProperties} />)}</div>
        <Land top={222} height={50}><path d="M0 70Q300 10 640 70T1440 40V400H0Z" fill="var(--w-sand)" /><path d="M0 220Q380 150 760 214T1440 180V400H0Z" fill="var(--w-foam)" opacity=".7" /></Land>
        {/* Dừa và dù trên bãi cát */}
        <svg viewBox="0 0 200 200" className="absolute top-[212vh] left-[4%] w-40 sm:w-56" fill="none" stroke="var(--w-palm)" strokeLinecap="round"><path d="M70 196C74 140 84 100 104 66" strokeWidth="9" /><path d="M104 66C80 44 52 48 38 66M104 66C94 34 66 22 48 28M104 66C112 32 142 22 160 32M104 66C132 50 160 60 168 82M104 66C116 78 124 96 120 112" strokeWidth="11" /></svg>
        <svg viewBox="0 0 120 120" className="absolute top-[222vh] right-[9%] w-24 sm:w-32"><path d="M60 24V112" stroke="var(--w-palm)" strokeWidth="5" strokeLinecap="round" /><path d="M8 58A52 44 0 0 1 112 58Q99 48 86 58 73 48 60 58 47 48 34 58 21 48 8 58Z" fill="var(--w-coral)" /></svg>
        <div className="absolute inset-x-0 top-[246vh] bottom-0 overflow-hidden">
          <Wave color="var(--w-sea-a)" seconds={40} mid={50} high={34} back className="h-32" style={{ top: 0, bottom: 'auto' }} />
          <div className="absolute inset-x-0 top-[7.9rem] bottom-0" style={{ background: 'var(--w-sea-a)' }} />
          <Wave color="var(--w-sea-b)" seconds={29} mid={56} high={30} className="h-36" style={{ top: '24vh', bottom: 'auto' }} />
          <div className="absolute inset-x-0 top-[calc(24vh+8.9rem)] bottom-0" style={{ background: 'var(--w-sea-b)' }} />
          <Wave color="var(--w-sea-c)" seconds={22} mid={56} high={26} back className="h-32" style={{ top: '52vh', bottom: 'auto' }} />
          <div className="absolute inset-x-0 top-[calc(52vh+7.9rem)] bottom-0" style={{ background: 'var(--w-sea-c)' }} />
          <svg viewBox="0 0 160 200" className="glitter" stroke="#bfeff5" strokeWidth="1.6" strokeLinecap="round"><path d="M58 8h44M70 22h26M48 38h30M90 40h22M62 58h48M40 78h24M84 80h34M66 100h30M50 122h18M88 124h30M70 148h22M56 172h12M92 176h14" /></svg>
        </div>
      </div>
    </div>
  );
}

/** Vạch nước chạy ngang mép trên theo vị trí cuộn, thay cho thanh cuộn đã ẩn */
export function Waterline() {
  const { scrollYProgress } = useScroll();
  const scaleX = useTransform(scrollYProgress, (p) => (typeof window !== 'undefined' && document.documentElement.scrollHeight > innerHeight + 1 ? p : 0));
  return <motion.div aria-hidden="true" style={{ scaleX }} className="pointer-events-none fixed inset-x-0 top-0 z-50 h-1 origin-left bg-linear-to-r from-aqua to-act" />;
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
  return <button type="button" className="min-h-11 transition-colors hover:text-turquoise motion-reduce:hidden" onClick={flip}>{still ? 'Bật chuyển động' : 'Tắt chuyển động'}</button>;
}
