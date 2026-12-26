'use client';
import { useEffect, useRef, useState } from 'react';
import { readTrip, setTrip, type Trip, tripParams } from '@/lib/trip';
import type { Filters } from './filters';
import { TripFields } from './trip-fields';

/** Đi đâu, khi nào, mấy người trên trang tìm kiếm. Chọn tới đâu tìm tới đó. Bám trên cùng khi cuộn ở màn hình rộng. */
export function TripBar({ f }: { f: Filters }) {
  const [draft, setDraft] = useState(() => readTrip(new URLSearchParams(f.raw)));
  const latest = useRef(f);
  latest.current = f;
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => { const t = readTrip(new URLSearchParams(f.raw)); setDraft(t); setTrip(t); }, [f.raw]);
  useEffect(() => () => clearTimeout(timer.current), []);
  function change(t: Trip) {
    setDraft(t);
    clearTimeout(timer.current);
    // Mới có ngày nhận phòng thì chưa tìm; đang bấm thêm bớt khách thì chờ bấm xong
    if (t.checkIn && !t.checkOut) return;
    // Đổi sang nơi đến khác thì điểm đo khoảng cách cũ không còn hợp
    const moved: Record<string, string> = t.city && t.city !== draft.city ? { place: '', radiusKm: '' } : {};
    timer.current = setTimeout(() => latest.current.patch({ ...tripParams(t), ...moved }), t.guests !== draft.guests || t.children !== draft.children || t.elderly !== draft.elderly ? 450 : 0);
  }
  return <TripFields trip={draft} set={change} catalogue={f.catalogue} look="bar" />;
}
