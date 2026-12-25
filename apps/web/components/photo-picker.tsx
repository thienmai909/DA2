'use client';
import { type DragEvent, useEffect, useRef, useState } from 'react';
import { api, errorText } from '@/lib/api';
import type { Media } from '@/lib/types';
import { Photo } from './photo';

export interface Shot { key: string; kind: Media['kind']; url: string; caption: string; /** Đang tải lên */ busy?: boolean; error?: string; note?: string }
let made = 0;
export const shotOf = (m: Pick<Media, 'kind' | 'url' | 'caption'>): Shot => ({ key: `a${++made}`, kind: m.kind, url: m.url, caption: m.caption });
const KIND = { IMAGE: 'Ảnh', PANORAMA: 'Ảnh 360 độ', VIDEO: 'Video' };
const MAX = 40;

/** Chọn, kéo thả, sắp xếp ảnh. Ảnh được tải lên ngay khi chọn; ảnh đầu tiên là ảnh đại diện. */
export function PhotoPicker({ shots, change }: { shots: Shot[]; change: (next: (now: Shot[]) => Shot[]) => void }) {
  const [over, setOver] = useState(false);
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const queue = useRef<[string, File, Media['kind']][]>([]);
  const running = useRef(0);
  const drag = useRef('');
  const live = useRef(true);
  useEffect(() => { live.current = true; return () => { live.current = false; queue.current = []; }; }, []);
  const patch = (key: string, p: Partial<Shot>) => change((now) => now.map((s) => (s.key === key ? { ...s, ...p } : s)));

  function next() {
    // Tối đa ba ảnh cùng lúc để mạng chậm không bị nghẽn
    while (running.current < 3 && queue.current.length) {
      const [key, file, kind] = queue.current.shift()!;
      running.current++;
      const form = new FormData();
      form.set('kind', kind);
      form.set('file', file);
      api<{ url: string; note: string }>('/uploads', { body: form }).then(({ url, note }) => patch(key, { url, note, busy: false }), (e) => patch(key, { error: errorText(e), busy: false }))
        .finally(() => { running.current--; if (live.current) next(); });
    }
  }
  function add(files: FileList | File[] | null, kind: Media['kind']) {
    const list = [...(files ?? [])].slice(0, MAX - shots.length);
    setError(files && files.length > list.length ? `Mỗi căn tối đa ${MAX} ảnh và video, đã bỏ bớt ${files.length - list.length} tệp` : '');
    const fresh = list.map((file): [Shot, File] => { const big = file.size > 20 * 1024 * 1024; return [{ key: `a${++made}`, kind, url: '', caption: '', busy: !big, error: big ? `${file.name} lớn hơn 20 MB` : undefined }, file]; });
    change((now) => [...now, ...fresh.map(([s]) => s)]);
    queue.current.push(...fresh.filter(([s]) => s.busy).map(([s, f]): [string, File, Media['kind']] => [s.key, f, kind]));
    next();
  }
  function paste() {
    const url = link.trim();
    if (!/^https:\/\/[^\s"'<>]+$/.test(url)) return setError('Liên kết phải bắt đầu bằng https://');
    setError('');
    setLink('');
    change((now) => [...now, { key: `a${++made}`, kind: /\.(mp4|webm|mov)(\?|$)/i.test(url) ? 'VIDEO' : 'IMAGE', url, caption: '' }]);
  }
  const move = (i: number, to: number) => change((now) => { const list = [...now]; const [one] = list.splice(i, 1); if (one) list.splice(to, 0, one); return list; });
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); if (e.dataTransfer.files.length) add(e.dataTransfer.files, 'IMAGE'); };
  const pick = (text: string, kind: Media['kind'], look: string) => <label className={`${look} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink`}>{text}<input type="file" multiple accept="image/*" className="sr-only" onChange={(e) => { add(e.target.files, kind); e.target.value = ''; }} /></label>;
  const cover = shots.findIndex((s) => s.kind === 'IMAGE');
  const waiting = shots.filter((s) => s.busy).length;
  return (
    <div className="grid gap-4">
      <div onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }} onDragLeave={() => setOver(false)} onDrop={drop} className={`grid justify-items-center gap-3 rounded-2xl border-2 border-dashed p-6 text-center ${over ? 'border-sea bg-pale' : 'border-cadet bg-foam'}`}>
        <p><b>Kéo ảnh vào đây</b> hoặc chọn từ máy. Nhận JPG, PNG, WebP, tối đa 20 MB mỗi ảnh.</p>
        <div className="flex flex-wrap justify-center gap-2">{pick('Chọn ảnh', 'IMAGE', 'btn')}{pick('Chọn ảnh 360 độ', 'PANORAMA', 'btn-quiet')}</div>
      </div>
      <p role="status" className={waiting ? 'font-medium' : 'sr-only'}>{waiting ? `Đang tải lên, còn ${waiting} ảnh…` : ''}</p>
      {shots.length > 0 && <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">{shots.map((s, i) => (
        <li key={s.key} draggable={!s.busy} onDragStart={() => { drag.current = s.key; }} onDragOver={(e) => { if (!drag.current) return; e.preventDefault(); const from = shots.findIndex((x) => x.key === drag.current); if (from >= 0 && from !== i) move(from, i); }} onDragEnd={() => { drag.current = ''; }} className="grid content-start gap-2 rounded-2xl border border-line p-2">
          <div className="relative aspect-4/3 overflow-hidden rounded-xl bg-foam">
            {s.busy ? <span className="wait absolute inset-0 grid place-items-center rounded-none! text-sm">Đang tải…</span> : s.error ? <span className="absolute inset-0 grid place-items-center bg-coral-soft p-2 text-center text-sm text-coral-ink">Không tải được</span>
              : s.kind === 'VIDEO' ? <video src={s.url} preload="metadata" muted className="absolute inset-0 size-full object-cover" /> : <Photo src={s.url} sizes="240px" />}
            {(i === cover || s.kind !== 'IMAGE') && !s.error && <b className="absolute top-1.5 left-1.5 rounded-full bg-night px-2.5 py-0.5 text-xs text-white">{i === cover ? 'Ảnh đại diện' : KIND[s.kind]}</b>}
          </div>
          {s.error ? <p role="alert" className="text-sm text-coral-ink">{s.error}</p> : <input aria-label={`Chú thích ảnh ${i + 1}`} placeholder="Chú thích" maxLength={200} value={s.caption} onChange={(e) => patch(s.key, { caption: e.target.value })} className="field min-h-10! text-sm" />}
          {s.note && <p className="text-sm text-coral-ink">{s.note}</p>}
          <div className="flex justify-between">
            <span className="flex"><Small label={`Đưa ảnh ${i + 1} lên trước`} off={i === 0} act={() => move(i, i - 1)} d="M12 5 7 10l5 5" /><Small label={`Đưa ảnh ${i + 1} ra sau`} off={i === shots.length - 1} act={() => move(i, i + 1)} d="m8 5 5 5-5 5" /></span>
            <Small label={`Bỏ ảnh ${i + 1}`} act={() => change((now) => now.filter((x) => x.key !== s.key))} d="m5 5 10 10M15 5 5 15" />
          </div>
        </li>))}</ul>}
      <div className="flex flex-wrap items-end gap-2"><label className="min-w-0 flex-1"><span className="label">Dán liên kết ảnh hoặc video .mp4</span><input className="field" value={link} inputMode="url" placeholder="https://" onChange={(e) => setLink(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); paste(); } }} /></label><button type="button" className="btn-quiet" disabled={!link || shots.length >= MAX} onClick={paste}>Thêm</button></div>
      {error && <p role="alert" className="text-sm text-coral-ink">{error}</p>}
    </div>
  );
}
const Small = ({ label, act, d, off }: { label: string; act: () => void; d: string; off?: boolean }) => <button type="button" aria-label={label} title={label} disabled={off} onClick={act} className="grid size-10 place-items-center rounded-full text-sea hover:bg-foam disabled:opacity-30"><svg viewBox="0 0 20 20" aria-hidden="true" className="size-4.5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg></button>;
