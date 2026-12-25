import type { Metadata } from 'next';
import { Frame } from '@/components/frame';
import { Missing } from '@/components/missing';

export const metadata: Metadata = { title: 'Không tìm thấy trang' };
export default function NotFound() { return <Frame missing><Missing title="Không có trang này" text="Đường dẫn bị gõ nhầm hoặc trang đã được dời đi. Bạn có thể tìm nhà theo nơi đến và số người." /></Frame>; }
