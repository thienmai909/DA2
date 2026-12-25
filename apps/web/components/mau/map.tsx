'use client';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import { useEffect, useRef } from 'react';
import type { SearchItem } from '@/lib/types';

const short = (n: number) => (n >= 1e6 ? `${(n / 1e6).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr` : `${Math.round(n / 1000)}k`);

/** Bản đồ ghim giá. active là căn đang được chỉ vào ở danh sách. */
export default function PriceMap({ items, active, onActive }: { items: SearchItem[]; active: string | null; onActive: (id: string) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const pins = useRef(new Map<string, L.Marker>());
  const callback = useRef(onActive);
  useEffect(() => { callback.current = onActive; });

  useEffect(() => {
    const m = L.map(box.current!, { scrollWheelZoom: false }).setView([15.8, 107], 5);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 18, attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(m);
    map.current = m;
    return () => { m.remove(); map.current = null; };
  }, []);
  useEffect(() => {
    const m = map.current;
    if (!m) return;
    const current = pins.current;
    for (const item of items) {
      const icon = L.divIcon({ className: 'mau-pin', html: `<span>${short(item.nightlyPrice)}</span>`, iconSize: [64, 32], iconAnchor: [32, 36] });
      const pin = L.marker([item.latitude, item.longitude], { icon, title: item.title, alt: item.title }).addTo(m);
      pin.on('click', () => callback.current(item.id));
      current.set(item.id, pin);
    }
    if (items.length) m.fitBounds(L.latLngBounds(items.map((i) => [i.latitude, i.longitude])), { padding: [50, 50], maxZoom: 14, animate: false });
    return () => { for (const pin of current.values()) pin.remove(); current.clear(); };
  }, [items]);
  useEffect(() => {
    for (const [id, pin] of pins.current) { pin.getElement()?.classList.toggle('is-active', id === active); pin.setZIndexOffset(id === active ? 1000 : 0); }
  }, [active, items]);
  return <div ref={box} className="isolate h-full w-full" role="region" aria-label="Bản đồ các căn" />;
}
