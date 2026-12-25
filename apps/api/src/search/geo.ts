export interface Point {
  latitude: number;
  longitude: number;
}
const EARTH_KM = 6371;
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Khoảng cách đường chim bay theo công thức haversine. */
export function distanceKm(a: Point, b: Point) {
  const h = Math.sin(rad(b.latitude - a.latitude) / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(rad(b.longitude - a.longitude) / 2) ** 2;
  return 2 * EARTH_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Hình chữ nhật bao quanh bán kính, để CSDL lọc nhanh bằng chỉ mục trước khi tính chính xác. */
export function boundingBox(center: Point, radius: number) {
  const dLat = (radius / EARTH_KM) * (180 / Math.PI) * 1.01;
  const dLng = dLat / Math.max(0.01, Math.cos(rad(center.latitude)));
  return {
    latitude: { gte: center.latitude - dLat, lte: center.latitude + dLat },
    longitude: { gte: center.longitude - dLng, lte: center.longitude + dLng },
  };
}
