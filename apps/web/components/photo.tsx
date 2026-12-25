import { srcSet } from '@/lib/photo';

/** Ảnh phủ kín khung cha. Chủ nhà dán được ảnh từ mọi tên miền https nên không dùng next/image. */
export function Photo({ src, alt = '', sizes, first }: { src: string | null; alt?: string; sizes: string; first?: boolean }) {
  if (!src) return <span className="absolute inset-0 grid place-items-center bg-foam p-1 text-center text-sm leading-tight text-mute">Chưa có ảnh</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} srcSet={srcSet(src)} sizes={sizes} alt={alt} loading={first ? 'eager' : 'lazy'} fetchPriority={first ? 'high' : undefined} className="absolute inset-0 size-full bg-foam object-cover" />;
}
