'use client';
import { Select } from '@/components/select';
import { ask } from '@/lib/ask';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { Require } from '@/components/session';
import { ErrorNote, StatusTag } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { ACTION, date, dateTime, money, percent, STATUS } from '@/lib/format';
import type { Booking, BookingAction } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

function Detail() {
  const { id } = useParams<{ id: string }>();
  const { data: b, error: loadError, setData, reload } = useLoad<Booking>(`/bookings/${id}`);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!b) return loadError ? <ErrorNote text={loadError} /> : <p className="text-mute">Đang tải…</p>;

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await work(); } catch (e) { setError(errorText(e)); reload(); }
    setBusy(false);
  }
  const act = async (action: BookingAction) => {
    if (action === 'cancel' && !(await ask('Hủy đơn này? Tiền cọc được hoàn theo chính sách hủy và không thể hoàn tác.', 'Hủy đơn'))) return;
    void run(async () => setData(await api<Booking>(`/bookings/${id}/actions`, { body: { action } })));
  };
  const pay = () => run(async () => { window.location.assign((await api<{ url: string }>(`/bookings/${id}/deposit`, { body: {} })).url); });
  function review(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void run(async () => { await api(`/bookings/${id}/review`, { body: { rating: Number(f.get('rating')), comment: f.get('comment') } }); reload(); });
  }
  const isGuest = b.viewer === 'GUEST';
  const contact = isGuest ? b.property.host : b.guest;
  const rows: [string, string][] = [
    ['Nhận phòng', date(b.checkIn)], ['Trả phòng', date(b.checkOut)], ['Số khách', String(b.guests)], [isGuest ? 'Chủ nhà' : 'Khách', contact.fullName + (contact.phone ? `, ${contact.phone}` : '')],
    [`Tiền phòng ${b.nights} đêm`, money(b.subtotal)], ['Phí dọn dẹp', money(b.cleaningFee)], ['Tổng', money(b.total)], ['Tiền cọc', money(b.depositAmount)],
    ...(b.commission ? [[`Hoa hồng ${percent(b.commission.percent)}${b.commission.estimated ? ' (dự kiến)' : ''}`, money(b.commission.amount)], ['Chủ nhà thực nhận', money(b.commission.net)]] as [string, string][] : []),
    ...(b.refundAmount ? [['Số tiền hoàn', money(b.refundAmount)] as [string, string]] : []), ...(b.note ? [['Lời nhắn', b.note] as [string, string]] : []),
  ];
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-5 pt-8">
      <div className="flex flex-wrap items-start justify-between gap-2"><div><h1>Đơn {b.code}</h1><Link className="text-sea underline" href={`/properties/${b.property.id}`}>{b.property.title}</Link></div><StatusTag status={b.status} /></div>
      {b.status === 'PENDING_DEPOSIT' && isGuest && <div className="grid gap-3 rounded-3xl bg-linear-to-br from-[#d3fafa] to-[#8ee5ee] p-5 shadow-mid sm:p-6"><p>Đặt cọc {money(b.depositAmount)} trước {dateTime(b.holdExpiresAt)} để giữ chỗ. Quá hạn đơn sẽ tự hủy.</p><button className="btn-go w-fit" disabled={busy} onClick={pay}>Đặt cọc</button></div>}
      <dl className="panel rise grid grid-cols-[auto_1fr] gap-x-6 gap-y-3">{rows.map(([k, v]) => <div key={k} className="contents"><dt className="text-mute">{k}</dt><dd className="text-right break-words">{v}</dd></div>)}</dl>
      <ErrorNote text={error} />
      {b.actions.length > 0 && <div className="flex flex-wrap gap-2">{b.actions.map((a) => <button key={a} className={a === 'cancel' ? 'btn-quiet text-coral-ink' : 'btn'} disabled={busy} onClick={() => act(a)}>{ACTION[a]}</button>)}</div>}
      {b.actions.includes('cancel') && isGuest && <p className="text-sm text-mute">Hủy trước ngày nhận phòng từ 7 ngày: hoàn đủ cọc. Từ 3 tới 6 ngày: hoàn một nửa. Dưới 3 ngày: không hoàn.</p>}
      {b.review ? <section className="panel rise"><h2>Đánh giá của khách</h2><p className="text-coral-ink">{'★'.repeat(b.review.rating)}</p><p>{b.review.comment}</p></section>
        : b.status === 'COMPLETED' && isGuest && <form onSubmit={review} className="panel rise grid gap-3"><h2>Đánh giá kỳ nghỉ</h2>
          <Select label="Số sao" name="rating" defaultValue="5" options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} sao` }))} />
          <label><span className="label">Nhận xét</span><textarea className="field" name="comment" rows={3} required minLength={10} maxLength={2000} /></label>
          <button className="btn w-fit" disabled={busy}>Gửi đánh giá</button></form>}
      <section><h2 className="rise mb-2">Lịch sử đơn</h2><ol className="grid gap-2 text-sm">{b.events.map((e) => <li key={e.createdAt + e.to} className="rise border-l-4 border-turquoise pl-3"><b>{STATUS[e.to]}</b> <span className="text-mute">{dateTime(e.createdAt)}</span>{e.reason && <><br />{e.reason}</>}</li>)}</ol></section>
    </div>
  );
}
export default function Page() { return <Require><Detail /></Require>; }
