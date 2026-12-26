import { useId } from 'react';
import { SITE } from '@/lib/site';

/* Mái nhà che trên hai lớp sóng, ô tròn là cửa sổ sáng đèn. Hình này cũng nằm ở app/icon.svg, sửa thì sửa cả hai. */
const HOUSE = 'M20.9 4.7a5 5 0 0 1 6.2 0L43.6 17.9A5 5 0 0 1 45.5 21.8V38.5a6 6 0 0 1-6 6H8.5a6 6 0 0 1-6-6V21.8A5 5 0 0 1 4.4 17.9Z';

export function Mark({ dark, className = '' }: { dark?: boolean; className?: string }) {
  const id = useId();
  return (
    <svg viewBox="0 0 48 48" aria-hidden="true" className={`${dark ? 'logo-dark' : ''} ${className}`}>
      <clipPath id={id}><path d={HOUSE} /></clipPath>
      <g clipPath={`url(#${id})`}>
        <path d="M0 0H48V48H0Z" fill="var(--logo-wall)" />
        <circle cx="24" cy="17.5" r="4" fill="var(--logo-lamp)" />
        <path className="logo-wave" d="M-24 30c6-6.5 12-6.5 18 0s12 6.5 18 0 12-6.5 18 0 12 6.5 18 0 12-6.5 18 0 12 6.5 18 0V48H-24Z" fill="var(--logo-wave, #40e0d0)" />
        <path className="logo-wave back" d="M-24 39c6-5 12-5 18 0s12 5 18 0 12-5 18 0 12 5 18 0 12-5 18 0 12 5 18 0V48H-24Z" fill="var(--logo-foam)" />
      </g>
    </svg>
  );
}

export function Logo({ dark, className = '' }: { dark?: boolean; className?: string }) {
  return <span className={`logo inline-flex items-center gap-2 font-display text-2xl leading-none font-extrabold whitespace-nowrap ${className}`}><Mark dark={dark} className="size-[1.55em] shrink-0" /><span className="pt-[.12em]">{SITE.name}</span></span>;
}
