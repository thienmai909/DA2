'use client';
import { useEffect, useRef, useState } from 'react';

type Box = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;
const lower = (s: string) => (s ? s[0]!.toLowerCase() + s.slice(1) : 'ô này');

function sentence(el: Box): string {
  const v = el.validity;
  const name = (el.getAttribute('aria-label') ?? (el.labels?.[0]?.querySelector('.label') ?? el.labels?.[0])?.textContent ?? '').replace(/\s*\(.*?\)/g, '').trim();
  const [min, max] = [el.getAttribute('min'), el.getAttribute('max')].map((x) => (x ? Number(x).toLocaleString('vi-VN') : ''));
  if (v.customError) return el.validationMessage;
  if (v.valueMissing) return el.type === 'checkbox' ? 'Hãy đánh dấu ô này' : `Hãy nhập ${lower(name)}`;
  if (v.badInput) return 'Ô này chỉ nhận số';
  if (v.typeMismatch) return el.type === 'email' ? 'Email chưa đúng, ví dụ ten@gmail.com' : 'Chưa đúng định dạng';
  if (v.tooShort) return `Cần ít nhất ${el.getAttribute('minlength')} ký tự, đang có ${el.value.length}`;
  if (v.rangeUnderflow || v.rangeOverflow) return min && max ? `Cần từ ${min} đến ${max}` : min ? `Nhỏ nhất là ${min}` : `Lớn nhất là ${max}`;
  if (v.stepMismatch) return `Cần là bội số của ${Number(el.getAttribute('step') ?? 1).toLocaleString('vi-VN')}`;
  return el.title || 'Chưa đúng định dạng';
}

/** Thay bong bóng báo lỗi mặc định của trình duyệt bằng câu tiếng Việt cùng kiểu với trang. Áp dụng cho mọi biểu mẫu. */
export function Valid() {
  const tip = useRef<HTMLParagraphElement>(null);
  const [bad, setBad] = useState<{ el: Box; text: string } | null>(null);
  useEffect(() => {
    let first: Box | null = null;
    const invalid = (e: Event) => {
      e.preventDefault();
      if (first) return;
      first = e.target as Box;
      requestAnimationFrame(() => {
        const el = first!;
        first = null;
        el.scrollIntoView({ block: 'center' });
        el.focus({ preventScroll: true });
        setBad({ el, text: sentence(el) });
      });
    };
    document.addEventListener('invalid', invalid, true);
    return () => document.removeEventListener('invalid', invalid, true);
  }, []);
  useEffect(() => {
    if (!bad) return;
    const { el } = bad;
    const p = tip.current!;
    const place = () => {
      const r = (el.closest('.field') ?? el).getBoundingClientRect();
      p.style.left = `${Math.max(12, Math.min(r.left, innerWidth - p.offsetWidth - 12))}px`;
      p.style.top = `${r.bottom + 8}px`;
    };
    p.showPopover();
    place();
    el.setAttribute('aria-invalid', 'true');
    const off = () => setBad(null);
    const timer = setTimeout(off, 8000);
    el.addEventListener('input', off);
    el.addEventListener('blur', off);
    addEventListener('scroll', place, { passive: true, capture: true });
    addEventListener('resize', place);
    return () => {
      clearTimeout(timer);
      el.removeEventListener('input', off);
      el.removeEventListener('blur', off);
      removeEventListener('scroll', place, { capture: true });
      removeEventListener('resize', place);
      el.removeAttribute('aria-invalid');
      if (p.matches(':popover-open')) p.hidePopover();
    };
  }, [bad]);
  return <p ref={tip} popover="manual" role="alert" className="tip">{bad?.text}</p>;
}
