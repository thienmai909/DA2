import { useSyncExternalStore } from 'react';
import { addDays, todayIso } from './format';
import { CITIES, PLACES } from './site';
import type { Catalogue } from './types';

/** Chuyến đi: đi đâu, ở ngày nào, mấy người. guests là tổng, đã gồm trẻ em và người lớn tuổi. */
export interface Trip { city: string; checkIn: string; checkOut: string; guests: number; children: number; elderly: number }
export const EMPTY: Trip = { city: '', checkIn: '', checkOut: '', guests: 0, children: 0, elderly: 0 };
export const TRIP_KEYS = Object.keys(EMPTY) as (keyof Trip)[];
export const MAX_GUESTS = 60;

export function readTrip(p: { get: (k: string) => string | null }): Trip {
  const n = (k: string) => { const v = Number(p.get(k)); return Number.isInteger(v) && v > 0 ? Math.min(v, MAX_GUESTS) : 0; };
  const [children, elderly] = [n('children'), n('elderly')];
  return { city: p.get('city') ?? '', checkIn: p.get('checkIn') ?? '', checkOut: p.get('checkOut') ?? '', guests: Math.max(n('guests'), children + elderly), children, elderly };
}
/** Dạng chuỗi để đưa lên địa chỉ trang. Mục trống là chuỗi rỗng. */
export const tripParams = (t: Trip): Record<keyof Trip, string> => ({ city: t.city, checkIn: t.checkOut && t.checkIn, checkOut: t.checkOut, guests: t.guests ? String(t.guests) : '', children: t.children ? String(t.children) : '', elderly: t.elderly ? String(t.elderly) : '' });
export const tripUrl = (t: Trip) => { const p = new URLSearchParams(Object.entries(tripParams(t)).filter(([, v]) => v)).toString(); return p ? `/tim?${p}` : '/tim'; };

const dayMonth = (iso: string) => `${Number(iso.slice(8))}/${Number(iso.slice(5, 7))}`;
export const nights = (a: string, b: string) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);
export const stayText = ({ checkIn: a, checkOut: b }: Trip, short?: boolean) => (!a ? '' : !b ? `${dayMonth(a)} – chọn ngày về` : `${dayMonth(a)} – ${dayMonth(b)}${short ? '' : `, ${nights(a, b)} đêm`}`);
export const guestText = (t: Trip, short?: boolean) => (t.guests ? [`${t.guests} khách`, !short && t.children && `${t.children} trẻ em`].filter(Boolean).join(', ') : '');

export interface City { value: string; label: string; text: string; count?: number; cover?: string | null }
/** Nơi đang có căn, xếp từ núi ra biển rồi tới các nơi khác theo tên. Chưa tải xong danh mục thì dùng danh sách có sẵn. */
export function citiesOf(catalogue: Catalogue | null): City[] {
  const known = catalogue?.criteria.find((c) => c.key === 'city')?.options ?? CITIES.map((c) => ({ value: c, label: c }));
  const place = (v: string) => { const i = CITIES.indexOf(v); return i < 0 ? CITIES.length : i; };
  return known.map((c) => ({ ...c, text: PLACES.find((p) => p.city === c.value)?.text ?? '' })).sort((a, b) => place(a.value) - place(b.value) || a.label.localeCompare(b.label, 'vi'));
}

/** Các khoảng ngày hay chọn, tính từ hôm nay. */
export function quickStays(today = todayIso()) {
  const day = new Date(`${today}T00:00:00Z`).getUTCDay();
  const friday = addDays(today, (5 - day + 7) % 7);
  const monday = addDays(friday, 3);
  const begun = day === 6 || day === 0; // đang trong cuối tuần thì thứ Sáu gần nhất thuộc tuần tới
  return [
    { text: begun ? 'Cuối tuần tới' : 'Cuối tuần này', from: friday, to: addDays(friday, 2) },
    { text: begun ? 'Cuối tuần sau nữa' : 'Cuối tuần sau', from: addDays(friday, 7), to: addDays(friday, 9) },
    { text: 'Giữa tuần, 3 đêm', from: monday, to: addDays(monday, 3) },
  ];
}

/** Chuyến đi đang tìm, dùng chung giữa ô tìm nhà ở trang chủ và thanh đầu trang, để khách không phải chọn lại khi đi qua các trang. */
let current = EMPTY;
const watchers = new Set<() => void>();
export function setTrip(t: Trip) { current = t; for (const f of watchers) f(); }
export const useTrip = () => useSyncExternalStore((f) => { watchers.add(f); return () => { watchers.delete(f); }; }, () => current, () => EMPTY);
