const GOOGLE = /^(www\.|maps\.)?google\.com(\.vn)?$/;
const HELP = 'Trong Google Maps, mở đúng căn nhà, bấm Chia sẻ rồi sao chép liên kết.';

/** Đọc liên kết tới một địa điểm trên Google Maps. Nút Chia sẻ trên điện thoại chép kèm cả tên nơi đó, nên chỉ lấy phần liên kết.
    Chỉ nhận đúng tên miền của Google Maps, vì khách sẽ bấm vào liên kết này. */
export function readMapUrl(text: string): { url: string } | { error: string } {
  const raw = /https?:\/\/[^\s"'<>]+/i.exec(text)?.[0] ?? text.trim();
  let u: URL;
  try { u = new URL(/^[a-z]+:/i.test(raw) ? raw : `https://${raw}`); } catch { return { error: `cần liên kết của Google Maps. ${HELP}` }; }
  const short = (u.hostname === 'maps.app.goo.gl' && /^\/[\w-]+\/?$/.test(u.pathname)) || (u.hostname === 'goo.gl' && /^\/maps\/[\w-]+/.test(u.pathname));
  const full = GOOGLE.test(u.hostname) && (/^\/maps(\/|$)/.test(u.pathname) || (u.hostname.startsWith('maps.') && u.pathname === '/'));
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || u.port || !(short || full)) return { error: `chỉ nhận liên kết của Google Maps. ${HELP}` };
  if (full && !/^\/maps\/(place|search|dir)\/./.test(u.pathname) && !['q', 'cid', 'query', 'destination', 'ftid'].some((k) => u.searchParams.get(k))) return { error: `liên kết này chưa chỉ vào địa điểm nào. ${HELP}` };
  u.protocol = 'https:';
  return { url: u.href };
}
