'use client';
import Image from 'next/image';
import Link from 'next/link';
import { STYLES } from '@/components/mau/shared';

const ABOUT = [
  'Khách tìm nhà bằng một câu nói tự nhiên. Trang tìm kiếm có bản đồ đi cùng danh sách.',
  'Mỗi lúc chỉ ngắm một căn với ảnh lớn. Trang tìm kiếm là danh sách tên và một khung chi tiết.',
  'Chọn tâm trạng rồi xem các căn đổi hạng ngay khi bấm tiêu chí.',
];

export default function Page() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 pb-24">
      <h1>Chọn phong cách cho Nguyên Căn</h1>
      <p className="mt-2 max-w-prose text-mute">Ba mẫu dưới đây dùng chung dữ liệu và hệ luật thật của dự án. Ảnh lấy từ Unsplash để minh họa.</p>
      <ul className="mt-8 grid gap-8 md:grid-cols-3">{STYLES.map((s, i) => <li key={s.slug}><Link href={`/mau/${s.slug}`} className="group block"><span className="relative block aspect-[16/10] border border-line overflow-hidden rounded-lg"><Image fill alt="" className="object-cover object-top" src={`/mau/${s.slug}.jpg`} sizes="(min-width: 768px) 33vw, 100vw" preload /></span><span className="mt-3 block text-lg font-semibold group-hover:underline">{s.name}</span><span className="text-mute">{ABOUT[i]}</span></Link></li>)}</ul>
    </main>
  );
}
