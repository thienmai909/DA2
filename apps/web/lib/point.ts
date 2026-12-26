/** Đưa mắt khách tới một chỗ: cuộn tới đó rồi viền sáng lên một lần. Khách tắt chuyển động thì chỉ cuộn tới. */
export function pointTo(el: HTMLElement | null, block: ScrollLogicalPosition = 'center') {
  if (!el) return;
  const still = document.documentElement.hasAttribute('data-still') || matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ block, behavior: still ? 'auto' : 'smooth' });
  if (!still) el.animate([{ outline: '3px solid transparent', outlineOffset: '10px' }, { outline: '3px solid var(--color-main)', outlineOffset: '4px', offset: 0.35 }, { outline: '3px solid transparent', outlineOffset: '4px' }], { duration: 1300, delay: 250, easing: 'ease-out' });
}
