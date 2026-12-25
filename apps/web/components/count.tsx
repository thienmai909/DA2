'use client';
import { useRef } from 'react';

/** Ô số có nút bớt và thêm. Vẫn gõ số trực tiếp được. */
export function Count({ label, hideLabel, unit, name, min = 1, max, value, start, onChange, placeholder }: { label: string; hideLabel?: boolean; /** Chữ đứng sau con số */ unit?: string; name?: string; min?: number; max: number; value?: string; /** Giá trị ban đầu khi ô không do trang cha giữ */ start?: string; onChange?: (v: string) => void; placeholder?: string }) {
  const box = useRef<HTMLInputElement>(null);
  function step(n: number) {
    const el = box.current!;
    const v = String(Math.max(min, Math.min(max, el.value ? Number(el.value) + n : min)));
    if (onChange) onChange(v); else el.value = v;
  }
  const button = 'grid h-full w-11 shrink-0 place-items-center text-xl font-semibold text-sea hover:bg-foam';
  return (
    <div className="min-w-0">
      {!hideLabel && <span className="label" aria-hidden="true">{label}</span>}
        <span className="field flex h-11 items-center justify-between overflow-hidden p-0! focus-within:border-sea">
          <button type="button" aria-label={`Bớt, ${label.toLowerCase()}`} className={button} onClick={() => step(-1)}>−</button>
          <span className="flex h-full min-w-0 flex-1 items-center justify-center">
          <input ref={box} aria-label={label} className={`h-full min-w-0 bg-transparent outline-offset-[-3px] ${unit && value ? 'pr-1 text-right font-medium' : 'w-full text-center'}`} style={unit && value ? { width: `${value.length + 1.5}ch` } : undefined} type="number" inputMode="numeric" name={name} min={min} max={max} placeholder={placeholder} defaultValue={onChange ? undefined : start} {...(onChange && { value: value ?? '', onChange: (e) => onChange(e.target.value) })} />
          {unit && value && <span aria-hidden="true">{unit}</span>}
          </span>
          <button type="button" aria-label={`Thêm, ${label.toLowerCase()}`} className={button} onClick={() => step(1)}>+</button>
        </span>
    </div>
  );
}
