'use client';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, type ReactNode, useRef } from 'react';
import { useSession } from '@/components/session';
import { photoOf } from '@/lib/photos';
import { useSearch } from '@/lib/search';
import type { Catalogue, Criterion, SearchItem } from '@/lib/types';

export const STYLES = [
  { slug: 'thien-nhien', name: 'Ấm áp gần thiên nhiên' },
  { slug: 'toi-gian', name: 'Sang trọng tối giản' },
  { slug: 'sac-mau', name: 'Trẻ trung nhiều màu' },
];

/** Bộ lọc trên địa chỉ trang, kèm hàm đổi từng tiêu chí. */
export function useFilters() {
  const params = useSearchParams();
  const router = useRouter();
  const path = usePathname();
  const raw = params.toString();
  const go = (p: URLSearchParams) => { p.delete('page'); router.replace(`${path}?${p}`, { scroll: false }); };
  return {
    ...useSearch(raw), raw,
    get: (k: string) => params.get(k) ?? '',
    all: (k: string) => params.getAll(k),
    set: (k: string, v: string) => { const p = new URLSearchParams(raw); if (v) p.set(k, v); else p.delete(k); go(p); },
    toggle: (k: string, v: string) => {
      const p = new URLSearchParams(raw);
      const rest = p.getAll(k).filter((x) => x !== v);
      const had = rest.length < p.getAll(k).length;
      p.delete(k);
      for (const x of had ? rest : [...rest, v]) p.append(k, x);
      go(p);
    },
    replace: go,
  };
}
export type Filters = ReturnType<typeof useFilters>;

export function detailHref(item: SearchItem, raw = '') {
  const keep = new URLSearchParams([...new URLSearchParams(raw)].filter(([k]) => ['checkIn', 'checkOut', 'guests'].includes(k)));
  return `/properties/${item.id}?${keep}`;
}

/** Unsplash tự thu nhỏ ảnh theo w, nên trình duyệt lấy thẳng cỡ cần dùng. */
const resize = ({ src, width }: { src: string; width: number }) => src.replace(/w=\d+/, `w=${width}`);

export function Photo({ item, src, sizes, className = '', priority }: { item?: SearchItem; src?: string; sizes: string; className?: string; priority?: boolean }) {
  return <Image loader={resize} src={src ?? photoOf(item!)} alt={item ? `Ảnh minh họa ${item.title}` : ''} fill sizes={sizes} preload={priority} className={`object-cover ${className}`} />;
}

export function NavLinks({ className }: { className: string }) {
  const { user } = useSession();
  return user ? <Link className={className} href="/bookings">Đơn của tôi</Link> : <Link className={className} href="/login">Đăng nhập</Link>;
}

/** Thanh nhỏ để chuyển qua lại giữa các mẫu, không thuộc thiết kế. */
export function Switcher() {
  const path = usePathname();
  return (
    <nav aria-label="Chuyển mẫu giao diện" className="fixed bottom-3 left-1/2 z-[1100] flex -translate-x-1/2 items-center gap-1 rounded-full bg-black/85 p-1 text-sm text-white shadow-lg">
      {STYLES.map((s, i) => <Link key={s.slug} href={`/mau/${s.slug}`} title={s.name} aria-label={`Mẫu ${i + 1}: ${s.name}`} aria-current={path.includes(s.slug) ? 'page' : undefined} className="grid h-10 min-w-10 place-items-center rounded-full px-3 whitespace-nowrap hover:bg-white/20 aria-[current=page]:bg-white aria-[current=page]:font-semibold aria-[current=page]:text-black"><span className="sm:hidden">Mẫu {i + 1}</span><span className="hidden sm:inline">{s.name}</span></Link>)}
    </nav>
  );
}

function Field({ c, f }: { c: Criterion; f: Filters }) {
  if (c.kind === 'multi') return <div className="col-span-2 grid grid-cols-2 gap-x-4">{c.options?.map((o) => <label key={o.value} className="flex min-h-10 cursor-pointer items-center gap-2"><input type="checkbox" className="size-4 accent-(--accent)" name={c.key} value={o.value} defaultChecked={f.all(c.key).includes(o.value)} />{o.label}</label>)}</div>;
  return (
    <label><span className="mb-1 block text-sm">{c.label}</span>
      {c.kind === 'number' ? <input className="mau-input" type="number" inputMode="numeric" autoComplete="off" name={c.key} min={c.min} max={c.max} step={c.step} defaultValue={f.get(c.key)} />
        : <select className="mau-input" name={c.key} defaultValue={f.get(c.key)}><option value="">Tất cả</option>{c.options?.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select>}
    </label>
  );
}

/** Hộp thoại chứa toàn bộ tiêu chí, tự dựng theo danh mục của API. Màu lấy từ biến CSS của từng mẫu. */
export function FilterDialog({ f, catalogue, className, children }: { f: Filters; catalogue: Catalogue | null; className: string; children: ReactNode }) {
  const box = useRef<HTMLDialogElement>(null);
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const p = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) if (v) p.append(k, String(v));
    f.replace(p);
    box.current?.close();
  }
  const sections = [...new Set(catalogue?.criteria.map((c) => c.section))];
  return (
    <>
      <button type="button" className={className} disabled={!catalogue} onClick={() => box.current?.showModal()}>{children}</button>
      <dialog ref={box} className="mau-dialog" aria-label="Bộ lọc" onClick={(e) => { if (e.target === box.current) box.current.close(); }}>
        {catalogue && <form key={f.raw} onSubmit={submit} className="grid gap-6 p-5 sm:p-7">
          <div className="flex items-center justify-between"><h2 className="text-2xl">Bộ lọc</h2><button type="button" className="mau-quiet" onClick={() => box.current?.close()}>Đóng</button></div>
          <div className="grid grid-cols-2 gap-4">
            <label><span className="mb-1 block text-sm">Nhận phòng</span><input className="mau-input" type="date" name="checkIn" defaultValue={f.get('checkIn')} /></label>
            <label><span className="mb-1 block text-sm">Trả phòng</span><input className="mau-input" type="date" name="checkOut" defaultValue={f.get('checkOut')} /></label>
          </div>
          {sections.map((s) => <fieldset key={s} className="grid grid-cols-2 gap-4"><legend className="mb-3 font-semibold">{s}</legend>{catalogue.criteria.filter((c) => c.section === s).map((c) => <Field key={c.key} c={c} f={f} />)}</fieldset>)}
          <div className="grid grid-cols-2 gap-4">
            <label><span className="mb-1 block text-sm">Tính khoảng cách từ</span><select className="mau-input" name="place" defaultValue={f.get('place')}><option value="">Không chọn</option>{catalogue.places.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}</select></label>
            <label><span className="mb-1 block text-sm">Sắp xếp</span><select className="mau-input" name="sort" defaultValue={f.get('sort')}>{catalogue.sorts.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
          </div>
          <div className="sticky bottom-0 -mx-5 -mb-5 flex gap-3 border-t border-(--line) bg-(--panel) p-4 sm:-mx-7 sm:-mb-7"><button className="mau-primary flex-1">Xem kết quả</button><button type="button" className="mau-quiet" onClick={() => { f.replace(new URLSearchParams()); box.current?.close(); }}>Xóa hết</button></div>
        </form>}
      </dialog>
    </>
  );
}

export function Notice({ f }: { f: Filters }) {
  if (f.error) return <p role="alert" className="py-6">{f.error}</p>;
  if (f.result?.total === 0) return <p className="py-6">Chưa có căn nào khớp. Hãy bớt tiện ích bắt buộc, tăng ngân sách hoặc đổi ngày.</p>;
  if (f.result?.relaxed) return <p className="py-3">Chưa căn nào đạt hết gợi ý cho nhóm bạn. Đây là các căn vẫn đúng bộ lọc bạn chọn.</p>;
  return null;
}
export const lower = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);
