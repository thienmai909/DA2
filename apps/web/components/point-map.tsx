'use client';
import { useEffect, useRef, useState } from 'react';
import { Lost, type Point, spotIcon, useMap, VIETNAM } from './map';

const round = (n: number) => Math.round(n * 1e6) / 1e6;

/** Tìm vị trí gần đúng theo địa chỉ, bằng dịch vụ miễn phí của OpenStreetMap. Chỉ gọi khi người dùng bấm nút, đúng quy định của dịch vụ. */
async function lookUp(address: string, city: string): Promise<{ at: Point; rough: boolean } | null> {
  for (const [q, rough] of [[address && `${address}, ${city}`, false], [city, true]] as const) {
    if (!q) continue;
    const r = await fetch(`https://nominatim.openstreetmap.org/search?${new URLSearchParams({ q, format: 'jsonv2', limit: '1', countrycodes: 'vn', 'accept-language': 'vi' })}`);
    if (!r.ok) throw new Error();
    const [one] = (await r.json()) as { lat: string; lon: string }[];
    if (one) return { at: { latitude: round(Number(one.lat)), longitude: round(Number(one.lon)) }, rough };
    // Dịch vụ cho tối đa một lượt hỏi mỗi giây
    if (!rough) await new Promise((done) => setTimeout(done, 1100));
  }
  return null;
}

/** Đặt ghim cho căn nhà: chạm lên bản đồ, kéo ghim, hoặc tìm theo địa chỉ đã điền */
export function PointMap({ at, address, city, pick }: { at: Point | null; address: string; city: string; pick: (p: Point) => void }) {
  const box = useRef<HTMLDivElement>(null);
  const { live, failed } = useMap(box, at ?? VIETNAM, at ? 16 : 6);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const send = useRef(pick);
  send.current = pick;
  const mine = useRef('');
  const [lat, lng] = [at?.latitude, at?.longitude];
  const choose = useRef((p: { lat: number; lng: number }) => { const q = { latitude: round(p.lat), longitude: round(p.lng) }; mine.current = `${q.latitude},${q.longitude}`; setNote(''); send.current(q); });

  useEffect(() => {
    if (!live) return;
    const click = (e: { latlng: { lat: number; lng: number } }) => choose.current(e.latlng);
    live.map.on('click', click);
    live.map.getContainer().style.cursor = 'crosshair';
    return () => { live.map.off('click', click); };
  }, [live]);
  useEffect(() => {
    if (!live || lat === undefined || lng === undefined) return;
    const m = live.L.marker([lat, lng], { icon: spotIcon(live.L, '#00707a'), draggable: true, title: 'Vị trí căn nhà, kéo để chỉnh' }).addTo(live.map);
    m.on('dragend', () => choose.current(m.getLatLng()));
    // Vị trí đến từ ô tọa độ hoặc từ địa chỉ thì đưa bản đồ tới đó; tự chạm thì giữ nguyên khung đang xem
    if (mine.current !== `${lat},${lng}`) live.map.setView([lat, lng], Math.max(16, live.map.getZoom()), { animate: false });
    return () => { m.remove(); };
  }, [live, lat, lng]);

  async function find() {
    setBusy(true);
    setNote('');
    try {
      const found = await lookUp(address.trim(), city.trim());
      if (!found) setNote('Không tìm thấy địa chỉ này. Bạn phóng to bản đồ rồi chạm vào đúng căn nhà.');
      // Chỉ ra được thành phố thì đưa bản đồ tới đó, không tự đặt ghim để tránh lưu nhầm vị trí
      else if (found.rough) { live?.map.setView([found.at.latitude, found.at.longitude], 14, { animate: false }); setNote(`Chưa tìm ra đúng địa chỉ, bản đồ đang ở ${city.trim()}. Chạm vào căn nhà để đặt ghim.`); }
      else { mine.current = ''; send.current(found.at); setNote('Vị trí theo địa chỉ có thể lệch. Kéo ghim về đúng căn nhà.'); }
    } catch { setNote('Chưa tra được địa chỉ. Bạn chạm lên bản đồ để đặt ghim.'); }
    setBusy(false);
  }
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2"><button type="button" className="btn-quiet" disabled={busy || !live || !(address.trim() || city.trim())} onClick={find}>{busy ? 'Đang tìm…' : 'Tìm theo địa chỉ'}</button><p role="status" className="min-w-0 flex-1 basis-56 text-sm">{note || (at ? 'Kéo ghim hoặc chạm chỗ khác để chỉnh.' : 'Chạm lên bản đồ để đặt ghim vào căn nhà.')}</p></div>
      <div className="map relative h-88 sm:h-104"><div ref={box} role="region" aria-label="Bản đồ chọn vị trí căn nhà" />{failed && <Lost />}</div>
    </div>
  );
}
