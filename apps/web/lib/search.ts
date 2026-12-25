'use client';
import { useEffect, useState } from 'react';
import { api, errorText } from './api';
import type { Catalogue, SearchResult } from './types';
import { useLoad } from './use-load';

/** Ghép bộ lọc trên địa chỉ trang với danh mục tiêu chí thành yêu cầu gửi API. */
export function toRequest(p: URLSearchParams, { criteria, places }: Catalogue) {
  const place = places.find((x) => x.key === p.get('place'));
  const chosen: Record<string, unknown> = {};
  for (const c of criteria) {
    const values = p.getAll(c.key).filter(Boolean);
    if (!values.length) continue;
    chosen[c.key] = c.kind === 'multi' ? values : c.kind === 'number' ? Number(values[0]) : values[0];
  }
  return {
    criteria: chosen, checkIn: p.get('checkIn') || undefined, checkOut: p.get('checkOut') || undefined, sort: p.get('sort') || undefined, page: Number(p.get('page')) || undefined,
    ...(p.get('ads') === '0' && { ads: false }),
    ...(place && { latitude: place.latitude, longitude: place.longitude }),
  };
}

/** Tìm kiếm theo chuỗi tham số. Giữ kết quả cũ trong lúc tải để trang không nhấp nháy. */
export function useSearch(raw: string) {
  const { data: catalogue, error: catalogueError } = useLoad<Catalogue>('/search/criteria');
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  useEffect(() => {
    if (!catalogue) return;
    let live = true;
    setBusy(true);
    api<SearchResult>('/search', { body: toRequest(new URLSearchParams(raw), catalogue) })
      .then((r) => { if (live) { setResult(r); setError(''); } })
      .catch((e) => { if (live) setError(errorText(e)); })
      .finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [raw, catalogue]);
  return { catalogue, result, busy: busy && !catalogueError, error: error || catalogueError };
}
