import { useSyncExternalStore } from 'react';

/** Các căn đang chọn để so sánh, nhớ trên máy của khách. Chỉ lưu mã và tên căn. */
export interface Compared { id: string; title: string }
export const MAX_COMPARE = 3;
const KEY = 'so-sanh';
const NONE: Compared[] = [];
let list: Compared[] | null = null;
const watchers = new Set<() => void>();

function read(): Compared[] {
  if (list) return list;
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    list = Array.isArray(saved) ? saved.filter((x): x is Compared => typeof x?.id === 'string' && typeof x?.title === 'string').slice(0, MAX_COMPARE) : NONE;
  } catch { list = NONE; }
  return list;
}
export function setCompare(next: Compared[]) {
  list = next.slice(0, MAX_COMPARE);
  try { localStorage.setItem(KEY, JSON.stringify(list)); } catch { /* vẫn dùng được trong lần xem này */ }
  for (const f of watchers) f();
}
export const toggleCompare = (home: Compared) => { const now = read(); setCompare(now.some((x) => x.id === home.id) ? now.filter((x) => x.id !== home.id) : [...now, { id: home.id, title: home.title }]); };
export const useCompare = () => useSyncExternalStore((f) => { watchers.add(f); return () => { watchers.delete(f); }; }, read, () => NONE);
