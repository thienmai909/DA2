import { api } from './api';
import { ask } from './ask';
import type { BulkResult, Property } from './types';

export type HomeAction = 'APPROVED' | 'REJECTED' | 'HIDDEN';
/** Đủ để hỏi và báo lại. Trang sửa căn chưa biết số đơn thì bỏ trống, máy chủ tự kiểm tra. */
export interface Target { id: string; title: string; status: Property['status']; bookings?: number; ads?: number }

export const bulk = (ids: string[], action: HomeAction | 'DELETE') => api<BulkResult>('/admin/properties/bulk', { body: { ids, action } });
const many = (list: Target[]) => (list.length === 1 ? list[0]!.title : `${list.length} căn`);
const names = (list: Target[]) => (list.length > 1 ? list.map((h) => h.title) : undefined);
const DONE: Record<HomeAction, string> = { APPROVED: 'Đã cho khách thấy', REJECTED: 'Đã từ chối', HIDDEN: 'Đã ẩn' };

/** Các hàm dưới đây trả về câu báo kết quả, hoặc null khi người dùng đổi ý. */
export async function setStatus(list: Target[], to: HomeAction): Promise<string | null> {
  const change = list.filter((h) => h.status !== to);
  if (!change.length) return `${many(list)} đã ở trạng thái này rồi`;
  if (to === 'HIDDEN' && !(await ask(`Ẩn ${many(change)}? Khách sẽ không tìm thấy nữa. Đơn đã đặt vẫn giữ nguyên, và bạn hiện lại được bất cứ lúc nào.`, 'Ẩn căn', { list: names(change) }))) return null;
  await bulk(change.map((h) => h.id), to);
  return `${DONE[to]} ${many(change)}`;
}

/** Căn từng có đơn thì sổ giao dịch còn gắn với căn đó, nên chỉ ẩn được. */
async function hideInstead(kept: Target[]): Promise<string | null> {
  const shown = kept.filter((h) => h.status !== 'HIDDEN');
  const why = `${many(kept)} đã có đơn đặt hoặc đơn quảng cáo, nên không xóa hẳn được: sổ giao dịch vẫn cần căn này.`;
  if (!shown.length) return `${why} Căn đang ẩn, khách không thấy.`;
  if (!(await ask(`${why} Bạn có muốn ẩn đi không? Khách sẽ không thấy nữa.`, 'Ẩn căn', { list: names(shown) }))) return null;
  await bulk(shown.map((h) => h.id), 'HIDDEN');
  return `Đã ẩn ${many(shown)}`;
}
export async function removeHomes(list: Target[]): Promise<{ note: string; gone: number } | null> {
  const locked = list.filter((h) => h.bookings || h.ads), free = list.filter((h) => !locked.includes(h));
  let kept = locked, gone = 0;
  if (free.length) {
    const rest = locked.length ? ` ${locked.length} căn khác bạn chọn đã có đơn nên sẽ được giữ lại.` : '';
    if (!(await ask(`Xóa hẳn ${many(free)}? Thông tin, ảnh và lịch của căn sẽ mất, không lấy lại được.${rest}`, free.length > 1 ? `Xóa hẳn ${free.length} căn` : 'Xóa hẳn', { danger: true, list: names(free) }))) return null;
    const r = await bulk(free.map((h) => h.id), 'DELETE');
    gone = r.done;
    kept = [...locked, ...r.kept];
  }
  const first = gone ? `Đã xóa hẳn ${gone === free.length ? many(free) : `${gone} căn`}` : '';
  const second = kept.length ? await hideInstead(kept) : '';
  if (!first && !second) return null;
  return { note: [first, second].filter(Boolean).join('. '), gone };
}
