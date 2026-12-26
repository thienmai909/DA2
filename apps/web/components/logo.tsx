import { SITE } from '@/lib/site';

/* Ô xanh bo góc với ngôi nhà nét trắng, theo mẫu VivaStay. Hình này cũng nằm ở app/icon.svg, sửa thì sửa cả hai. */
export const Mark = ({ className = '' }: { className?: string }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true" className={className}>
    <rect width="48" height="48" rx="14" fill="#4774ae" />
    <path d="M14.5 34.5V22.5L24 13.5l9.5 9V34.5Z" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinejoin="round" />
  </svg>
);

/** `plain`: chỉ có tên, dùng ở chân trang như mẫu */
export function Logo({ plain, className = '' }: { plain?: boolean; className?: string }) {
  return <span className={`inline-flex items-center gap-2.5 font-display text-[1.6rem] leading-none font-extrabold whitespace-nowrap ${className}`}>{!plain && <Mark className="size-[1.4em] shrink-0" />}<span className="pt-[.12em]">{SITE.name}</span></span>;
}
