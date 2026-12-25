'use client';
import Link from 'next/link';
import { useState } from 'react';
import { date, money, percent, STATUS } from '@/lib/format';
import type { Earnings, EarningTotals } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { Figures, MONTHS, MonthSelect } from './month';
import { ErrorNote } from './ui';

/** Dương là web chuyển cho chủ nhà, âm là chủ nhà nộp thêm vì hoa hồng lớn hơn tiền cọc web đang giữ. */
export const owed = (n: number) => (n >= 0 ? `Web chuyển cho chủ nhà ${money(n)}` : `Chủ nhà nộp cho web ${money(-n)}`);

export function EarningLines({ lines }: { lines: Earnings['lines'] }) {
  return (
    <ul className="grid gap-3 text-sm">{lines.map((l) => (
      <li key={l.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-t border-line pt-3">
        <span className="min-w-0"><Link className="font-semibold underline underline-offset-4" href={`/bookings/${l.id}`}>{l.code}</Link> {l.title}<span className="block text-mute">{l.status === 'COMPLETED' ? STATUS.COMPLETED : 'Khách hủy muộn, giữ lại cọc'}, {date(l.earnedAt)}{l.settledAt ? `, đã đối soát ${date(l.settledAt)}` : ', chưa đối soát'}</span></span>
        <span className="sm:text-right">{money(l.revenue)}<span className="block text-mute">Hoa hồng {percent(l.percent)}: {money(l.commission)}</span></span>
      </li>
    ))}</ul>
  );
}
export const earningFigures = (t: EarningTotals): [string, string, string?][] => [
  ['Doanh thu', money(t.revenue), `${t.bookings} đơn`], ['Hoa hồng cho web', money(t.commission)], ['Chủ nhà thực nhận', money(t.revenue - t.commission)],
];

export function HostEarnings() {
  const [month, setMonth] = useState(() => MONTHS()[0]!.value);
  const { data, error } = useLoad<Earnings>(`/host/earnings?month=${month}`);
  return (
    <section className="grid gap-3">
      <div className="flex flex-wrap items-end justify-between gap-3"><div><h2 className="rise">Thu nhập</h2>{data && <p className="text-mute">Hoa hồng đang áp dụng cho đơn mới: {percent(data.percent)} tiền phòng</p>}</div><MonthSelect value={month} onChange={setMonth} /></div>
      <ErrorNote text={error} />
      {data && <><Figures items={earningFigures(data.totals)} />
        {data.lines.length ? <div className="panel grid gap-3"><p>{data.totals.unsettled ? `Còn ${data.totals.unsettled} đơn chưa đối soát. ${owed(data.totals.unsettledPayable)}.` : 'Tháng này đã đối soát xong.'}</p><EarningLines lines={data.lines} /></div> : <p className="text-mute">Tháng này chưa có đơn hoàn thành.</p>}</>}
    </section>
  );
}
