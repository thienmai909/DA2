'use client';
import { useCallback, useEffect, useState } from 'react';
import { api, errorText } from './api';

/** Tải dữ liệu theo đường dẫn. path = null thì chưa tải. */
export function useLoad<T>(path: string | null) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!path) return;
    let live = true;
    api<T>(path).then((d) => { if (live) { setData(d); setError(''); } }).catch((e) => { if (live) setError(errorText(e)); });
    return () => { live = false; };
  }, [path, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, error, reload, setData };
}
