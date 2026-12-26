'use client';
import type * as Leaflet from 'leaflet';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { money, TYPE } from '@/lib/format';
import { placeOf } from '@/lib/search';
import type { Pin } from '@/lib/types';
import { type Filters, KM } from './filters';
import { Lost, spotIcon, stillNow, useMap, VIETNAM } from './map';
import { Photo } from './photo';
import { Select } from './select';
import { Star } from './ui';

/** 1.200.000 thành "1,2 tr", 850.000 thành "850k" */
const short = (n: number) => (n >= 1_000_000 ? `${(n / 1_000_000).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} tr` : `${Math.round(n / 1000)}k`);
/** Zoom gần nhất mà các căn vẫn dính nhau thì mở danh sách thay vì phóng thêm */
const CLOSE = 16;

/** Mọi căn khớp bộ lọc trên bản đồ. Khách bấm vào giá để xem căn, hoặc chọn một điểm để tìm quanh đó. */
export function HomesMap({ f, pins, query }: { f: Filters; pins?: Pin[]; query: string }) {
  const box = useRef<HTMLDivElement>(null);
  const { live, failed } = useMap(box, VIETNAM, 6, true);
  const [picked, setPicked] = useState<string[]>([]);
  const [asking, setAsking] = useState(false);
  const center = placeOf(f.get('place'), f.catalogue!.places);
  const km = Number(f.get('radiusKm')) || 0;
  const [lat, lng] = [center?.latitude, center?.longitude];
  const latest = useRef(f);
  latest.current = f;

  /** Tìm quanh một điểm thay cho tìm theo thành phố. Làm tròn khoảng 10 mét cho địa chỉ trang gọn. */
  function around(at: Leaflet.LatLng) {
    setAsking(false);
    setPicked([]);
    const { lat: a, lng: b } = at.wrap();
    const now = latest.current;
    now.patch({ place: `${a.toFixed(4)},${b.toFixed(4)}`, radiusKm: now.get('radiusKm') || '10', city: '' });
  }
  const go = useRef(around);
  go.current = around;

  // Đưa mọi căn vào khung khi kết quả hoặc điểm tìm đổi, không động tới khi khách chỉ kéo bản đồ
  const frame = pins && `${pins.map((p) => p.id).sort().join()}|${lat},${lng},${km}`;
  useEffect(() => {
    if (!live || !pins || f.busy) return;
    const area = live.L.latLngBounds(pins.map((p) => [p.latitude, p.longitude]));
    if (lat !== undefined && lng !== undefined) area.extend(km ? live.L.latLng(lat, lng).toBounds(km * 2000) : [lat, lng]);
    if (area.isValid()) live.map.fitBounds(area, { padding: [34, 34], maxZoom: 15, animate: false });
    else live.map.setView([VIETNAM.latitude, VIETNAM.longitude], 6);
    // frame đã gồm mọi thứ cần theo dõi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, frame, f.busy]);

  // Các căn quá gần nhau trên màn hình được gộp thành một chấm có số
  useEffect(() => {
    if (!live || !pins) return;
    const { L, map } = live;
    const layer = L.layerGroup().addTo(map);
    const draw = () => {
      layer.clearLayers();
      const groups: { x: number; y: number; list: Pin[] }[] = [];
      for (const p of pins) {
        const { x, y } = map.project([p.latitude, p.longitude]);
        const g = groups.find((o) => Math.abs(o.x - x) < 62 && Math.abs(o.y - y) < 40);
        if (g) g.list.push(p); else groups.push({ x, y, list: [p] });
      }
      for (const { list } of groups) {
        const many = list.length > 1, one = list[0]!;
        const name = many ? `${list.length} căn gần nhau, từ ${money(Math.min(...list.map((p) => p.nightlyPrice)))}` : `${one.title}, ${money(one.nightlyPrice)} một đêm`;
        const area = L.latLngBounds(list.map((p) => [p.latitude, p.longitude]));
        const m = L.marker(many ? area.getCenter() : [one.latitude, one.longitude], { icon: L.divIcon({ className: many ? 'pin pin-many' : 'pin', html: `<span>${many ? list.length : short(one.nightlyPrice)}</span>`, iconSize: [64, 44] }), title: name, riseOnHover: true });
        m.on('click', () => {
          if (!many || map.getZoom() >= CLOSE || area.getNorthEast().equals(area.getSouthWest())) return setPicked(list.map((p) => p.id));
          map.fitBounds(area, { padding: [70, 70], maxZoom: CLOSE + 1, animate: !stillNow() });
        });
        m.addTo(layer);
        const el = m.getElement();
        el?.setAttribute('aria-label', name);
        el?.toggleAttribute('data-on', list.some((p) => picked.includes(p.id)));
      }
    };
    draw();
    map.on('zoomend', draw);
    return () => { map.off('zoomend', draw); layer.remove(); };
  }, [live, pins, picked]);

  // Điểm đang tìm quanh và vòng bán kính
  useEffect(() => {
    if (!live || lat === undefined || lng === undefined) return;
    const { L, map } = live;
    const m = L.marker([lat, lng], { icon: spotIcon(L, '#ee8a52'), draggable: true, title: 'Điểm đang tìm quanh, kéo để đổi chỗ', zIndexOffset: -1000 }).addTo(map);
    m.on('dragend', () => go.current(m.getLatLng()));
    const ring = km ? L.circle([lat, lng], { radius: km * 1000, color: '#ee8a52', weight: 2, fillColor: '#ee8a52', fillOpacity: 0.08, interactive: false }).addTo(map) : null;
    return () => { m.remove(); ring?.remove(); };
  }, [live, lat, lng, km]);

  // Bấm vào nền: đang hỏi điểm thì nhận điểm, không thì đóng thẻ đang mở
  useEffect(() => {
    if (!live) return;
    const click = (e: Leaflet.LeafletMouseEvent) => { if (asking) go.current(e.latlng); else setPicked([]); };
    live.map.on('click', click);
    live.map.getContainer().style.cursor = asking ? 'crosshair' : '';
    return () => { live.map.off('click', click); };
  }, [live, asking]);
  useEffect(() => {
    if (!asking && !picked.length) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') { setAsking(false); setPicked([]); } };
    addEventListener('keydown', esc);
    return () => removeEventListener('keydown', esc);
  }, [asking, picked]);

  useEffect(() => { setPicked([]); }, [frame]);

  const shown = pins?.filter((p) => picked.includes(p.id)) ?? [];
  return (
    <div className="mt-4 grid gap-3">
      <div className="flex min-h-12 flex-wrap items-center gap-x-4 gap-y-2">
        {asking ? <><p role="status" className="font-bold">Chạm vào nơi bạn muốn ở gần.</p><button type="button" className="btn-quiet" onClick={() => live && around(live.map.getCenter())}>Lấy giữa bản đồ</button><button type="button" className="min-h-11 px-2 font-bold text-sea underline underline-offset-4" onClick={() => setAsking(false)}>Thôi</button></>
          : <><button type="button" className="btn-quiet" disabled={!live} onClick={() => { setPicked([]); setAsking(true); }}>{center ? 'Chọn điểm khác' : 'Tìm quanh một điểm'}</button>
            {center && <><Select label="Cách tối đa" hideLabel className="w-44" value={f.get('radiusKm')} onChange={(v) => f.set('radiusKm', v)} options={[{ value: '', label: 'Không giới hạn' }, ...[...new Set([...KM, ...(km ? [String(km)] : [])])].map((v) => ({ value: v, label: `Trong ${Number(v).toLocaleString('vi-VN')} km` }))]} /><button type="button" className="min-h-11 px-2 font-bold text-sea underline underline-offset-4" onClick={() => f.patch({ place: '', radiusKm: '' })}>Bỏ điểm này</button></>}</>}
      </div>
      <div className="map relative h-[70dvh] min-h-96 lg:h-[calc(100dvh-13rem)]">
        <div ref={box} role="region" aria-label="Bản đồ các căn" />
        {failed ? <Lost /> : pins?.length === 0 && !f.busy && <p role="status" className="absolute inset-x-3 top-3 z-[1100] mx-auto w-fit max-w-md rounded-xl bg-card px-4 py-2.5 text-center shadow-mid">{center && km ? `Không có căn nào trong ${km.toLocaleString('vi-VN')} km quanh điểm này. Hãy tăng khoảng cách hoặc chọn điểm khác.` : 'Chưa có căn nào khớp. Hãy bớt tiện ích, tăng ngân sách hoặc đổi ngày ở.'}</p>}
        {shown.length > 0 && <div role="region" aria-label="Căn đang chọn" className="absolute inset-x-3 bottom-8 z-[1100] mx-auto grid max-h-[60%] max-w-md gap-2 overflow-y-auto rounded-2xl bg-card p-2 shadow-high [scrollbar-width:thin]">
          <button type="button" aria-label="Đóng" onClick={() => setPicked([])} className="absolute top-1.5 right-1.5 z-10 grid size-11 place-items-center rounded-full text-2xl leading-none hover:bg-foam">×</button>
          {shown.map((p) => <Link key={p.id} href={`/properties/${p.id}${query ? `?${query}` : ''}`} className="grid grid-cols-[7rem_minmax(0,1fr)] items-center gap-3 rounded-xl p-1 hover:bg-foam">
            <span className="relative aspect-4/3 overflow-hidden rounded-lg bg-foam"><Photo src={p.cover} sizes="112px" /></span>
            <span className="min-w-0 pr-10 leading-snug"><b className="block">{p.title}</b><span className="block text-sm text-mute">{TYPE[p.type]}, {p.city}{p.ratingCount > 0 && <span className="whitespace-nowrap">, <Star /> {p.ratingAvg.toLocaleString('vi-VN', { minimumFractionDigits: 1 })}</span>}</span><span className="block text-sm">{p.maxGuests}&nbsp;khách, {p.bedrooms}&nbsp;phòng ngủ</span><span className="block"><b className="whitespace-nowrap">{money(p.nightlyPrice)}</b> / đêm</span></span>
          </Link>)}
        </div>}
      </div>
    </div>
  );
}
