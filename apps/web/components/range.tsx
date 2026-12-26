'use client';
import { type CSSProperties, useEffect, useRef, useState } from 'react';
import { money } from '@/lib/format';

/** Kéo hết sang phải nghĩa là không giới hạn giá */
const MIN = 500_000, MAX = 15_000_000, STEP = 250_000;

/** Thanh kéo ngân sách mỗi đêm. value rỗng là không giới hạn. Số đổi ngay khi kéo, onChange chỉ gọi khi đã dừng tay. */
export function Budget({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const from = value ? Math.min(MAX, Math.max(MIN, Number(value))) : MAX;
  const [now, setNow] = useState(from);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const send = useRef(onChange);
  send.current = onChange;
  useEffect(() => setNow(from), [from]);
  useEffect(() => () => clearTimeout(timer.current), []);
  // Giá gõ tay trên địa chỉ trang có thể vượt thanh kéo, vẫn ghi đúng số đang lọc
  const text = now < MAX ? money(now) : Number(value) > MAX ? money(Number(value)) : 'Không giới hạn';
  return (
    <label className="block">
      <span className="flex justify-between gap-4"><span>Ngân sách mỗi đêm</span><b className="whitespace-nowrap">{text}</b></span>
      <input type="range" className="range" min={MIN} max={MAX} step={STEP} value={now} aria-valuetext={text} style={{ '--fill': `${((now - MIN) / (MAX - MIN)) * 100}%` } as CSSProperties}
        onChange={(e) => { const n = Number(e.target.value); setNow(n); clearTimeout(timer.current); timer.current = setTimeout(() => send.current(n < MAX ? String(n) : ''), 250); }} />
    </label>
  );
}
