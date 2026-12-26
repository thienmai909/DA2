'use client';
import { useEffect, useState } from 'react';
import { api, errorText } from './api';
import type { Catalogue, SearchResult } from './types';

/** Nơi để đo khoảng cách: một nơi có sẵn, hoặc điểm khách chọn trên bản đồ, ghi dạng "11.942,108.445". */
export function placeOf(value: string | null, places: Catalogue['places']) {
  const m = /^(-?\d{1,2}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?)$/.exec(value ?? '');
  if (!m) return places.find((x) => x.key === value);
  const [latitude, longitude] = [Number(m[1]), Number(m[2])];
  return Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180 ? { key: value!, label: 'điểm bạn chọn', latitude, longitude } : undefined;
}

/** Ghép bộ lọc trên địa chỉ trang với danh mục tiêu chí thành yêu cầu gửi API. */
export function toRequest(p: URLSearchParams, { criteria, places }: Catalogue) {
  const place = placeOf(p.get('place'), places);
  const chosen: Record<string, unknown> = {};
  for (const c of criteria) {
    // Chưa chọn nơi để đo thì khoảng cách không có nghĩa, gửi lên API sẽ báo lỗi
    if (c.needsCenter && !place) continue;
    const values = p.getAll(c.key).filter(Boolean);
    if (!values.length) continue;
    chosen[c.key] = c.kind === 'multi' ? values : c.kind === 'number' ? Number(values[0]) : values[0];
  }
  return {
    criteria: chosen, checkIn: p.get('checkIn') || undefined, checkOut: p.get('checkOut') || undefined, sort: (p.get('sort') !== 'distance' || place) && p.get('sort') || undefined, page: Number(p.get('page')) || undefined,
    ...(p.get('xem') === 'ban-do' && { map: true }),
    ...(p.get('ads') === '0' && { ads: false }),
    ...(place && { latitude: place.latitude, longitude: place.longitude }),
  };
}

/** Nhớ trong lúc còn mở tab, để bấm quay lại thì trang có đủ nội dung ngay và trình duyệt trả về đúng chỗ đang xem. Luôn hỏi lại API để có số mới. */
let known: Catalogue | null = null;
const results = new Map<string, SearchResult>();
/** Gọi khi đăng nhập hoặc đăng xuất: quản trị viên nhận kết quả có thêm vết suy diễn, không để lẫn sang tài khoản khác. */
export const forgetSearches = () => results.clear();

export function useCatalogue() {
  const [catalogue, setCatalogue] = useState(known);
  const [error, setError] = useState('');
  useEffect(() => {
    let live = true;
    api<Catalogue>('/search/criteria').then((c) => { known = c; if (live) { setCatalogue(c); setError(''); } }).catch((e) => { if (live && !known) setError(errorText(e)); });
    return () => { live = false; };
  }, []);
  return { catalogue, error };
}

export async function runSearch(raw: string, catalogue: Catalogue) {
  const r = await api<SearchResult>('/search', { body: toRequest(new URLSearchParams(raw), catalogue) });
  results.delete(raw);
  results.set(raw, r);
  if (results.size > 30) results.delete(results.keys().next().value!);
  return r;
}
export const recall = (raw: string) => results.get(raw) ?? null;

/** Tìm kiếm theo chuỗi tham số. Giữ kết quả cũ trong lúc tải để trang không nhấp nháy. */
export function useSearch(raw: string) {
  const { catalogue, error: catalogueError } = useCatalogue();
  const [result, setResult] = useState(() => recall(raw));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    if (!catalogue) return;
    let live = true;
    setBusy(true);
    const old = recall(raw);
    if (old) setResult(old);
    runSearch(raw, catalogue)
      .then((r) => { if (live) { setResult(r); setError(''); } })
      .catch((e) => { if (live) setError(errorText(e)); })
      .finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [raw, catalogue]);
  return { catalogue, result, busy: busy && !catalogueError, error: error || catalogueError };
}
