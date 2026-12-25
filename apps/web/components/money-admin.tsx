'use client';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { ask } from '@/lib/ask';
import { api, errorText } from '@/lib/api';
import { dateTime, LOG, money, PAYMENT_KIND, percent } from '@/lib/format';
import type { CommissionReport, Ledger, LogEntry } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { earningFigures, EarningLines, owed } from './earnings';
import { Figures, MONTHS, MonthSelect } from './month';
import { ErrorNote, Loading } from './ui';

type Host = CommissionReport['hosts'][number];

function Rate({ label, value, placeholder, save }: { label: string; value: number | null; placeholder?: string; save: (percent: number | null) => Promise<void> }) {
  function submit(e: FormEvent<HTMLFormElement>) { e.preventDefault(); const v = String(new FormData(e.currentTarget).get('percent')); void save(v === '' ? null : Number(v)); }
  return <form onSubmit={submit} className="flex items-end gap-2"><label><span className="label">{label}</span><input key={String(value)} className="field w-36!" type="number" name="percent" min={0} max={50} step={0.1} required={!placeholder} placeholder={placeholder} defaultValue={value ?? ''} /></label><button className="btn-quiet">Lưu</button></form>;
}

export function Commission() {
  const [month, setMonth] = useState(() => MONTHS()[0]!.value);
  const { data, error: loadError, reload } = useLoad<CommissionReport>(`/admin/commission?month=${month}`);
  const [error, setError] = useState('');
  const [open, setOpen] = useState('');
  const run = async (work: Promise<unknown>) => { try { await work; setError(''); } catch (e) { setError(errorText(e)); } reload(); };
  async function settle(h: Host) {
    if (await ask(`Đánh dấu đã đối soát ${h.totals.unsettled} đơn của ${h.fullName}? ${owed(h.totals.unsettledPayable)}. Hệ thống chỉ ghi sổ, không tự chuyển tiền.`, 'Đã đối soát')) await run(api('/admin/commission/settlements', { body: { hostId: h.id, month, payable: h.totals.unsettledPayable } }));
  }
  async function undo(h: Host, id: string) {
    if (await ask(`Hủy lần đối soát này của ${h.fullName}? Các đơn quay về chưa đối soát, bản ghi cũ vẫn được giữ trong nhật ký.`, 'Hủy đối soát')) await run(api(`/admin/commission/settlements/${id}`, { method: 'DELETE' }));
  }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-4"><MonthSelect value={month} onChange={setMonth} />
        {data && <Rate label="Hoa hồng chung (%)" value={data.defaultPercent} save={(p) => run(api('/admin/commission/rate', { method: 'PUT', body: { percent: p } }))} />}</div>
      <ErrorNote text={error || loadError} />
      {data && <>
        <Figures items={[...earningFigures(data.totals), ['Chưa đối soát', `${data.totals.unsettled} đơn`]]} />
        <p className="max-w-[70ch] text-sm text-mute">Hoa hồng tính trên tiền phòng của đơn hoàn thành, không tính phí dọn dẹp. Khách hủy muộn thì tính trên phần cọc giữ lại. Mỗi đơn dùng tỷ lệ tại lúc đặt, nên đổi tỷ lệ không ảnh hưởng đơn cũ.</p>
        {data.hosts.map((h) => { const done = [...new Set(h.lines.map((l) => l.settlementId).filter((x) => x !== null))]; return (
          <article key={h.id} className="panel grid gap-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-full min-w-0"><h2 className="text-xl!">{h.fullName}</h2><p className="text-sm text-mute">{h.email}</p>
                <p className="mt-2">{h.totals.bookings ? `${h.totals.bookings} đơn, doanh thu ${money(h.totals.revenue)}, hoa hồng ${money(h.totals.commission)}` : 'Chưa có doanh thu trong tháng'}</p>
                {h.totals.unsettled > 0 && <p className="font-semibold">{owed(h.totals.unsettledPayable)}</p>}</div>
              <Rate label="Tỷ lệ riêng (%)" value={h.customPercent} placeholder={`Chung ${percent(data.defaultPercent)}`} save={(p) => run(api(`/admin/commission/hosts/${h.id}`, { method: 'PUT', body: { percent: p } }))} />
            </div>
            {h.totals.bookings > 0 && <div className="flex flex-wrap gap-2">
              {h.totals.unsettled > 0 && <button className="btn" onClick={() => settle(h)}>Đánh dấu đã đối soát</button>}
              <button className="btn-quiet" aria-expanded={open === h.id} onClick={() => setOpen(open === h.id ? '' : h.id)}>{open === h.id ? 'Ẩn các đơn' : 'Xem các đơn'}</button>
              {done.map((id) => <button key={id} className="btn-quiet text-coral-ink" onClick={() => undo(h, id)}>Hủy đối soát</button>)}</div>}
            {open === h.id && <EarningLines lines={h.lines} />}
          </article>); })}
      </>}
    </div>
  );
}

export function LedgerView() {
  const [month, setMonth] = useState(() => MONTHS()[0]!.value);
  const { data, error: loadError, reload } = useLoad<Ledger>(`/admin/payments?month=${month}`);
  const [error, setError] = useState('');
  async function refund(id: string, amount: number) {
    if (!(await ask(`Xác nhận bạn đã chuyển trả ${money(amount)} cho người trả thừa? Hệ thống ghi một dòng hoàn tiền và không xóa được.`, 'Đã hoàn tiền'))) return;
    try { await api(`/admin/payments/${id}/refunded`, { body: {} }); setError(''); reload(); } catch (e) { setError(errorText(e)); }
  }
  return (
    <div className="grid gap-4"><MonthSelect value={month} onChange={setMonth} /><ErrorNote text={error || loadError} />
      {data && <><Figures items={[['Tiền cọc nhận', money(data.totals.deposits)], ['Tiền quảng cáo', money(data.totals.ads)], ['Đã hoàn', money(data.totals.refunds)], ['Còn giữ', money(data.totals.net)]]} />
        {data.rows.length === 0 && <p className="text-mute">Chưa có giao dịch trong tháng.</p>}
        {data.rows.length > 0 && <ul className="panel grid gap-3 text-sm">{data.rows.map((r) => <li key={r.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-line not-first:border-t not-first:pt-3">
          <span><b>{PAYMENT_KIND[r.kind]}</b> {r.bookingId ? <Link className="underline underline-offset-4" href={`/bookings/${r.bookingId}`}>{r.code}</Link> : r.code}<span className="block text-mute">{dateTime(r.settledAt)}, {{ mock: 'cổng giả lập', vnpay: 'VNPay', manual: 'ghi sổ tay' }[r.provider] ?? r.provider}{r.gatewayRef && `, mã cổng ${r.gatewayRef}`}{r.extra && (r.needsRefund ? ', trả thừa, cần hoàn' : ', trả thừa, đã hoàn')}</span></span>
          <span className="flex items-center gap-3"><b>{r.kind === 'REFUND' ? '−' : ''}{money(r.amount)}</b>{r.needsRefund && <button className="btn-quiet" onClick={() => refund(r.id, r.amount)}>Đã hoàn tiền</button>}</span></li>)}</ul>}</>}
    </div>
  );
}

const WORD: Record<string, string> = { APPROVED: 'đang hiển thị', PENDING: 'chờ duyệt', HIDDEN: 'đã ẩn', REJECTED: 'bị từ chối' };
const text = (v: unknown): string => (v === null ? 'không có' : Array.isArray(v) ? v.join(', ') : typeof v === 'object' ? Object.values(v as object).map(text).join(' / ') : typeof v === 'boolean' ? (v ? 'bật' : 'tắt') : typeof v === 'number' ? new Intl.NumberFormat('vi-VN').format(v) : (WORD[String(v)] ?? String(v)));
const FIELD: Record<string, string> = { changed: 'Đã đổi', from: 'Trước', to: 'Sau', month: 'Tháng', payable: 'Số tiền', bookings: 'Đơn', note: 'Ghi chú', refundAmount: 'Tiền hoàn', amount: 'Số tiền', created: 'Thêm mới', updated: 'Đã sửa', skipped: 'Bỏ qua', failed: 'Lỗi', homes: 'Số căn' };
export function Logs() {
  const { data, error } = useLoad<LogEntry[]>('/admin/logs');
  return (
    <div className="grid gap-3"><ErrorNote text={error} />{!data && !error && <Loading />}
      {data?.length === 0 && <p className="text-mute">Chưa có thao tác nào.</p>}
      {data && data.length > 0 && <ul className="panel grid gap-3 text-sm">{data.map((l) => <li key={l.id} className="border-line not-first:border-t not-first:pt-3"><b>{LOG[l.action] ?? l.action}</b>: {l.target}<span className="block">{Object.entries(l.detail).filter(([k, v]) => FIELD[k] && v !== '').map(([k, v]) => `${FIELD[k]}: ${text(v)}`).join('. ')}</span><span className="block text-mute">{l.actor.fullName}, {dateTime(l.createdAt)}</span></li>)}</ul>}</div>
  );
}
