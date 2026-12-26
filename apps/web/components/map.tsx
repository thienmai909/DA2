'use client';
import 'leaflet/dist/leaflet.css';
import './map.css';
import type * as Leaflet from 'leaflet';
import { type RefObject, useEffect, useRef, useState } from 'react';

export interface Point { latitude: number; longitude: number }
export type L = typeof Leaflet;
export interface Live { L: L; map: Leaflet.Map }

/** Nền bản đồ. OpenStreetMap miễn phí, chỉ hợp với lượng truy cập nhỏ; web đông khách thì đặt NEXT_PUBLIC_MAP_TILES sang nhà cung cấp có hợp đồng. */
const TILES = process.env.NEXT_PUBLIC_MAP_TILES || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
export const VIETNAM: Point = { latitude: 16.2, longitude: 107.8 };
const ISLANDS: [string, number, number][] = [['Quần đảo Hoàng Sa<br>(Việt Nam)', 16.5, 112], ['Quần đảo Trường Sa<br>(Việt Nam)', 10, 114.2]];
/** Tên tiếng nước ngoài in sẵn ở Trường Sa, che bằng một mảnh màu biển */
const HIDE: [number, number] = [9.5, 112.88];
/** Phóng gần ngoài khơi thì nền hiện thêm nhiều tên tiếng nước ngoài không che xuể, nên từ mức này bản đồ dừng ở vùng biển gần bờ. Mọi đảo có homestay (Lý Sơn, Phú Quý, Côn Đảo) vẫn nằm trong khung. */
const NEAR = 7, COAST: [[number, number], [number, number]] = [[-60, -180], [80, 110.4]];
const coarse = () => matchMedia('(pointer: coarse)').matches;
export const stillNow = () => document.documentElement.hasAttribute('data-still') || matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Dựng bản đồ trong khung. free = true: kéo và lăn chuột được ngay. false: phải bấm vào bản đồ trước, để cuộn trang không bị vướng. */
export function useMap(box: RefObject<HTMLDivElement | null>, start: Point, zoom: number, free = false) {
  const [live, setLive] = useState<Live | null>(null);
  const [failed, setFailed] = useState(false);
  const first = useRef({ start, zoom });
  useEffect(() => {
    let gone = false;
    let map: Leaflet.Map | undefined;
    let size: ResizeObserver | undefined;
    import('leaflet').then((m) => {
      const L = (m as unknown as { default?: L }).default ?? m;
      if (gone || !box.current) return;
      const { start: s, zoom: z } = first.current;
      const still = stillNow();
      map = L.map(box.current, { center: [s.latitude, s.longitude], zoom: z, minZoom: 5, maxZoom: 19, zoomSnap: 0.5, maxBoundsViscosity: 1, scrollWheelZoom: free, dragging: free || !coarse(), zoomControl: false, zoomAnimation: !still, fadeAnimation: !still, markerZoomAnimation: !still });
      map.attributionControl.setPrefix(false);
      L.control.zoom({ zoomInTitle: 'Phóng to', zoomOutTitle: 'Thu nhỏ' }).addTo(map);
      let got = 0, lost = 0;
      L.tileLayer(TILES, { maxZoom: 19, referrerPolicy: 'strict-origin-when-cross-origin', attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>' })
        .on('tileload', () => { got++; setFailed(false); }).on('tileerror', () => { lost++; if (!got && lost > 3) setFailed(true); }).addTo(map);
      for (const [name, a, b] of ISLANDS) L.marker([a, b], { icon: L.divIcon({ className: 'sea-name', html: name, iconSize: [150, 62] }), interactive: false, keyboard: false }).addTo(map);
      L.marker(HIDE, { icon: L.divIcon({ className: 'sea-name', iconSize: [64, 24] }), interactive: false, keyboard: false }).addTo(map);
      const stay = () => { map!.setMaxBounds(map!.getZoom() >= NEAR ? COAST : undefined); };
      map.on('zoomend', stay);
      stay();
      if (!free) map.once('click', () => { map!.scrollWheelZoom.enable(); map!.dragging.enable(); });
      // Khung đổi cỡ (xoay điện thoại, mở bộ lọc) thì vẽ lại cho kín
      size = new ResizeObserver(() => map!.invalidateSize());
      size.observe(box.current);
      setLive({ L, map });
    }).catch(() => { if (!gone) setFailed(true); });
    return () => { gone = true; size?.disconnect(); map?.remove(); setLive(null); };
  }, [box, free]);
  return { live, failed };
}

export const Lost = () => <p role="status" className="absolute inset-x-3 top-3 z-[1100] mx-auto w-fit rounded-xl bg-card px-4 py-2 text-center shadow-mid">Chưa tải được nền bản đồ. Kiểm tra mạng rồi mở lại trang.</p>;

/** Ghim hình giọt nước, dùng cho đúng một điểm */
export const spotIcon = (L: L, color: string) => L.divIcon({ className: 'pin-spot', iconSize: [40, 48], iconAnchor: [20, 46], html: `<span><svg viewBox="0 0 40 48" aria-hidden="true"><path d="M20 46s16-14.500 16-27A16 16 0 0 0 4 19c0 12.500 16 27 16 27Z" fill="${color}" stroke="white" stroke-width="2.500"/><circle cx="20" cy="19" r="6" fill="white"/></svg></span>` });

/** Vị trí của một căn, chỉ xem */
export function SpotMap({ at, label }: { at: Point; label: string }) {
  const box = useRef<HTMLDivElement>(null);
  const { live, failed } = useMap(box, at, 14);
  const { latitude, longitude } = at;
  useEffect(() => {
    if (!live) return;
    const m = live.L.marker([latitude, longitude], { icon: spotIcon(live.L, '#ee8a52'), interactive: false, keyboard: false }).addTo(live.map);
    live.map.setView([latitude, longitude], 14, { animate: false });
    return () => { m.remove(); };
  }, [live, latitude, longitude]);
  return <div className="map relative size-full"><div ref={box} role="region" aria-label={label} />{failed && <Lost />}</div>;
}
