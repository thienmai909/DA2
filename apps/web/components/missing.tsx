import Link from 'next/link';
import type { ReactNode } from 'react';
import { Mark } from './logo';

/** Trang không có hoặc gặp lỗi: nói rõ chuyện gì xảy ra và đưa ra lối đi tiếp. */
export const Missing = ({ title, text, children }: { title: string; text: string; children?: ReactNode }) => (
  <div className="panel mx-auto mt-12 grid w-full max-w-xl justify-items-center gap-4 py-10! text-center shadow-mid">
    <Mark className="size-20" />
    <h1>{title}</h1>
    <p className="max-w-[44ch] text-lg text-mute">{text}</p>
    <div className="mt-2 flex flex-wrap justify-center gap-2">{children ?? <><Link href="/tim" className="btn">Tìm nhà</Link><Link href="/" className="btn-quiet">Về trang chủ</Link></>}</div>
  </div>
);
