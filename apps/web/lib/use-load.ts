'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, errorText } from './api';

/** Dữ liệu đã xem, để bấm quay lại thì trang hiện ngay và giữ đúng chỗ đang xem. Xóa khi đăng nhập hoặc đăng xuất. */
const kept = new Map<string, unknown>();
export const forgetKept = () => kept.clear();

/** Tải dữ liệu theo đường dẫn. path = null thì chưa tải. keep: hiện ngay dữ liệu lần trước rồi tải lại. */
export function useLoad<T>(path: string | null, keep = false) {
  const [data, setData] = useState<T | null>(() => (keep && path ? ((kept.get(path) as T | undefined) ?? null) : null));
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    api<T>(path).then((d) => { if (keep) kept.set(path, d); if (live) { setData(d); setError(''); } }).catch((e) => { if (live) setError(errorText(e)); });
    return () => { live = false; };
  }, [path, version, keep]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, reload, setData };
}
