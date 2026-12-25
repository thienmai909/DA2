'use client';
import '@photo-sphere-viewer/core/index.css';
import { useEffect, useRef, useState } from 'react';

export default function Panorama({ url, caption }: { url: string; caption: string }) {
  const box = useRef<HTMLDivElement>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let viewer: { destroy(): void } | undefined;
    let live = true;
    setFailed(false);
    import('@photo-sphere-viewer/core').then(({ Viewer }) => {
      if (!live || !box.current) return;
      const v = new Viewer({ container: box.current, panorama: url, caption, navbar: ['zoom', 'caption', 'fullscreen'], loadingTxt: 'Đang tải ảnh 360 độ' });
      v.addEventListener('panorama-error', () => setFailed(true));
      viewer = v;
    }).catch(() => setFailed(true));
    return () => { live = false; viewer?.destroy(); };
  }, [url, caption]);
  return <div className="relative h-full w-full"><div ref={box} className="h-full w-full" />{failed && <p className="absolute inset-0 grid place-items-center bg-white">Không tải được ảnh 360 độ.</p>}</div>;
}
