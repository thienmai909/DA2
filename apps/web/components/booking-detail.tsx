'use client';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { type FormEvent, type ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { api, errorText } from '@/lib/api';
import { ask } from '@/lib/ask';
import { ACTION, date, dateTime, money, percent, place, STATUS } from '@/lib/format';
import type { Booking, BookingAction, BookingStatus } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { Missing } from './missing';
import { Photo } from './photo';
import { ErrorNote, Loading, Star, Stars } from './ui';

const AREA = { GUEST: '', HOST: '/host', ADMIN: '/admin' } as const;
const WHO = { GUEST: 'Khách', HOST: 'Chủ nhà', ADMIN: 'Quản trị viên', SYSTEM: 'Hệ thống' };
const GATE: Record<string, string> = { mock: 'Cổng giả lập', vnpay: 'VNPay', manual: 'Ghi sổ tay' };
const PAY: Record<string, string> = { PENDING: 'Chưa hoàn tất', SUCCEEDED: 'Thành công', FAILED: 'Không thành công', NEEDS_REFUND: 'Trả thừa, theo dõi ở Dòng tiền' };
const day = (iso: string) => new Intl.DateTimeFormat('vi-VN', { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));

/** Một câu nói rõ đang chờ ai làm gì, theo người đang xem. */
function nextStep(b: Booking): string {
  const me = b.viewer, refund = money(b.refundAmount);
  const text: Record<BookingStatus, [string, string, string]> = {
    PENDING_DEPOSIT: [`Đặt cọc ${money(b.depositAmount)} trước ${dateTime(b.holdExpiresAt)} để giữ chỗ. Quá hạn, đơn tự hủy và lịch được mở lại.`, `Khách đang giữ chỗ tới ${dateTime(b.holdExpiresAt)}. Bạn chưa cần làm gì.`, `Khách đang giữ chỗ tới ${dateTime(b.holdExpiresAt)}. Quá hạn, hệ thống tự hủy đơn.`],
    DEPOSIT_PAID: ['Bạn đã cọc xong. Chủ nhà sẽ xác nhận đơn, trạng thái được cập nhật ngay tại trang này.', 'Khách đã cọc. Hãy xác nhận để khách yên tâm chuẩn bị chuyến đi.', 'Khách đã cọc, đang chờ chủ nhà xác nhận.'],
    CONFIRMED: [`Mọi thứ đã sẵn sàng. Hẹn bạn ${day(b.checkIn).toLowerCase()}, ${date(b.checkIn)}.`, `Chuẩn bị đón khách ${day(b.checkIn).toLowerCase()}, ${date(b.checkIn)}. Khi khách tới, bấm "${ACTION.check_in}".`, `Khách nhận phòng ${date(b.checkIn)}.`],
    CHECKED_IN: ['Chúc bạn có kỳ nghỉ vui. Cần hỗ trợ gì, hãy gọi cho chủ nhà.', `Khách đang ở tới ${date(b.checkOut)}. Khi khách rời đi, bấm "${ACTION.complete}".`, `Khách đang ở tới ${date(b.checkOut)}.`],
    COMPLETED: [b.review ? 'Cảm ơn bạn đã ở và để lại đánh giá.' : 'Kỳ nghỉ đã kết thúc. Bạn thấy căn nhà thế nào?', 'Đơn đã hoàn thành và được tính vào thu nhập.', 'Đơn đã hoàn thành và được tính hoa hồng.'],
    CANCELLED: ['Đơn đã hủy, không có khoản nào phải hoàn.', 'Đơn đã hủy, lịch đã được mở lại.', 'Đơn đã hủy, không có khoản nào phải hoàn.'],
    EXPIRED: ['Đã quá hạn đặt cọc nên đơn tự hủy. Nếu vẫn muốn ở, bạn có thể đặt lại.', 'Khách không đặt cọc kịp, lịch đã được mở lại.', 'Khách không đặt cọc kịp, lịch đã được mở lại.'],
    REFUND_PENDING: [`Bạn sẽ được hoàn ${refund}. Khi chuyển tiền xong, đơn sẽ đổi sang "${STATUS.REFUNDED}".`, `Khách được hoàn ${refund} từ tiền cọc web đang giữ. Bạn không cần làm gì.`, `Chuyển ${refund} cho khách, sau đó đánh dấu đã hoàn tiền.`],
    REFUNDED: [`Đã hoàn ${refund} cho bạn.`, `Đã hoàn ${refund} cho khách.`, `Đã hoàn ${refund} cho khách.`],
  };
  return text[b.status][me === 'GUEST' ? 0 : me === 'HOST' ? 1 : 2];
}

/** Các bước của đơn. Đơn bị hủy đi theo nhánh hủy và hoàn tiền. */
function steps(b: Booking): { text: string; at?: string; state: 'done' | 'now' | 'next' }[] {
  const when = (s: BookingStatus) => b.events.find((e) => e.to === s)?.createdAt;
  const broken = ['CANCELLED', 'EXPIRED', 'REFUND_PENDING', 'REFUNDED'].includes(b.status);
  const main: [string, BookingStatus][] = [['Tạo đơn', 'PENDING_DEPOSIT'], ['Đặt cọc', 'DEPOSIT_PAID'], ['Xác nhận', 'CONFIRMED'], ['Nhận phòng', 'CHECKED_IN'], ['Trả phòng', 'COMPLETED']];
  if (!broken) {
    const reached = main.findIndex(([, s]) => s === b.status);
    return main.map(([text, s], i) => ({ text, at: when(s), state: i <= reached ? 'done' : i === reached + 1 ? 'now' : 'next' }));
  }
  const list = main.filter(([, s]) => when(s)).map(([text, s]) => ({ text, at: when(s), state: 'done' as const }));
  if (b.status === 'EXPIRED') return [...list, { text: 'Quá hạn cọc', at: when('EXPIRED'), state: 'done' }];
  if (b.status === 'CANCELLED') return [...list, { text: 'Đã hủy', at: when('CANCELLED'), state: 'done' }];
  return [...list, { text: 'Đã hủy', at: when('REFUND_PENDING'), state: 'done' }, { text: 'Hoàn tiền', at: when('REFUNDED'), state: b.status === 'REFUNDED' ? 'done' : 'now' }];
}

const Tick = () => <svg viewBox="0 0 16 12" aria-hidden="true" className="w-3.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m2 6 4 4 8-8" /></svg>;
const Box = ({ title, children }: { title: string; children: ReactNode }) => <section className="panel grid content-start gap-4"><h2 className="text-xl!">{title}</h2>{children}</section>;
const Line = ({ name, strong, children }: { name: ReactNode; strong?: boolean; children: ReactNode }) => <div className={`flex justify-between gap-6 ${strong ? 'border-t border-line pt-3 text-lg font-bold' : ''}`}><dt className={strong ? '' : 'text-mute'}>{name}</dt><dd className="text-right whitespace-nowrap">{children}</dd></div>;

function Code({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() { try { await navigator.clipboard.writeText(code); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* trình duyệt chặn thì người dùng vẫn bôi đen để chép được */ } }
  return <button type="button" onClick={copy} aria-label={`Chép mã đơn ${code}`} className="inline-flex min-h-10 items-center gap-2 rounded-full bg-foam px-3.5 font-semibold hover:bg-pale"><span className="tracking-wide">{code}</span>{copied ? <span className="text-sm font-medium text-sea">Đã chép</span> : <svg viewBox="0 0 20 20" aria-hidden="true" className="size-4 text-sea" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><rect x="7" y="7" width="10" height="10" rx="2.5" /><path d="M13 7V5.5A2.5 2.5 0 0 0 10.500 3h-5A2.500 2.500 0 0 0 3 5.500v5A2.500 2.500 0 0 0 5.500 13H7" /></svg>}</button>;
}

/** Đồng hồ giữ chỗ. Hết giờ thì hỏi lại máy chủ, vì đồng hồ trên máy khách có thể lệch. */
function HoldClock({ until, over }: { until: string; over: () => void }) {
  const left = () => Math.max(0, Math.ceil((Date.parse(until) - Date.now()) / 1000));
  const [s, setS] = useState(left);
  useEffect(() => { const t = setInterval(() => setS(left()), 1000); return () => clearInterval(t); });
  const done = s === 0;
  useEffect(() => { if (!done) return; over(); const t = setInterval(over, 10_000); return () => clearInterval(t); }, [done, over]);
  return <p className="text-sm">{done ? 'Đã hết giờ giữ chỗ, đang kiểm tra lại đơn…' : <>Còn giữ chỗ cho bạn <b className="text-lg whitespace-nowrap">{Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</b></>}</p>;
}

function CancelDialog({ b, close, done }: { b: Booking; close: () => void; done: (reason: string) => void }) {
  const box = useRef<HTMLDialogElement>(null);
  const keep = useRef<HTMLButtonElement>(null);
  // Con trỏ đứng sẵn ở nút giữ đơn, để lỡ nhấn Enter không hủy mất đơn
  useEffect(() => { box.current?.showModal(); keep.current?.focus(); }, []);
  const mine = b.viewer === 'GUEST';
  const paid = b.status !== 'PENDING_DEPOSIT';
  return (
    <dialog ref={box} className="sheet p-6" aria-labelledby="huy-don" onClose={close} onClick={(e) => { if (e.target === e.currentTarget) box.current?.close(); }}>
      <form onSubmit={(e) => { e.preventDefault(); done(String(new FormData(e.currentTarget).get('reason')).trim()); }} className="grid gap-4">
        <h2 id="huy-don">Hủy đơn {b.code}?</h2>
        <p>{!paid ? 'Đơn chưa đặt cọc nên không có khoản nào phải hoàn. Lịch sẽ được mở lại.' : b.cancelRefund ? <>{mine ? 'Bạn được hoàn' : 'Khách được hoàn'} <b>{money(b.cancelRefund)}</b> trên {money(b.depositAmount)} đã cọc.</> : <>Đã sát ngày nhận phòng nên <b>không được hoàn cọc</b> {money(b.depositAmount)}.</>} Không thể hoàn tác.</p>
        <label><span className="label">Lý do{mine && ' (không bắt buộc)'}</span><textarea className="field" name="reason" rows={3} maxLength={300} required={!mine} placeholder={mine ? '' : 'Khách sẽ đọc được lý do này'} /></label>
        <div className="flex justify-end gap-2"><button type="button" ref={keep} className="btn-quiet" onClick={() => box.current?.close()}>Giữ lại đơn</button><button className="btn-danger">Hủy đơn</button></div>
      </form>
    </dialog>
  );
}

export function BookingDetail() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { data: b, error: loadError, setData, reload } = useLoad<Booking>(`/bookings/${id}`, true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cancelling, setCancelling] = useState(false);
  // Nút đặt cọc đã cuộn khỏi màn hình thì hiện thanh dưới trên điện thoại
  const [away, setAway] = useState(false);
  const watcher = useRef<IntersectionObserver>(null);
  const payBox = useCallback((el: HTMLElement | null) => {
    watcher.current?.disconnect();
    if (!el) return setAway(false);
    watcher.current = new IntersectionObserver(([e]) => setAway(!e!.isIntersecting));
    watcher.current.observe(el);
  }, []);
  // Mỗi vai trò xem đơn trong khu vực của mình, để menu và nền đúng chỗ
  const home = b ? `${AREA[b.viewer]}/bookings/${id}` : '';
  useEffect(() => { if (home && location.pathname !== home) router.replace(home); }, [home, router]);
  if (!b) return loadError ? <Missing title="Không mở được đơn này" text={loadError}><Link href="/bookings" className="btn">Về danh sách đơn</Link></Missing> : <div className="pt-8"><Loading /></div>;

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await work(); } catch (e) { setError(errorText(e)); reload(); }
    setBusy(false);
  }
  const send = (action: BookingAction, reason?: string) => run(async () => setData(await api<Booking>(`/bookings/${id}/actions`, { body: { action, ...(reason && { reason }) } })));
  async function act(action: BookingAction) {
    if (action === 'cancel') return setCancelling(true);
    if (action === 'mark_refunded' && !(await ask(`Bạn đã chuyển ${money(b!.refundAmount)} cho ${b!.guest.fullName}? Hệ thống ghi một dòng hoàn tiền vào sổ và không xóa được.`, 'Đã chuyển tiền'))) return;
    if (action === 'complete' && !(await ask('Khách đã trả phòng? Đơn sẽ hoàn thành và được tính vào thu nhập.', 'Khách đã trả phòng'))) return;
    await send(action);
  }
  const pay = () => run(async () => { window.location.assign((await api<{ url: string }>(`/bookings/${id}/deposit`, { body: {} })).url); });
  function review(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void run(async () => { await api(`/bookings/${id}/review`, { body: { rating: Number(f.get('rating')), comment: f.get('comment') } }); reload(); });
  }
  const guest = b.viewer === 'GUEST';
  const people: [string, { fullName: string; phone: string | null }][] = b.viewer === 'ADMIN' ? [['Khách', b.guest], ['Chủ nhà', b.property.host]] : guest ? [['Chủ nhà', b.property.host]] : [['Khách', b.guest]];
  const paid = b.payments.filter((p) => p.kind === 'DEPOSIT' && p.status === 'SUCCEEDED').reduce((n, p) => n + p.amount, 0);
  const live = ['DEPOSIT_PAID', 'CONFIRMED', 'CHECKED_IN'].includes(b.status);
  const urgent = ['PENDING_DEPOSIT', 'REFUND_PENDING'].includes(b.status) || (b.status === 'DEPOSIT_PAID' && b.viewer === 'HOST');
  const closed = ['CANCELLED', 'EXPIRED', 'REFUNDED'].includes(b.status);
  const lost = [...b.events].reverse().find((e) => ['CANCELLED', 'REFUND_PENDING'].includes(e.to));
  const main = b.actions.filter((a) => a !== 'cancel');
  const path = steps(b);
  // Đơn đã chắc chắn thì việc khách hay cần nhất là gọi cho chủ nhà
  const call = guest && ['CONFIRMED', 'CHECKED_IN'].includes(b.status) ? b.property.host.phone : null;
  return (
    <div className="grid gap-5">
      <header className="panel flex items-start gap-4 p-3! sm:items-center sm:gap-6 sm:p-4!">
        <Link href={`/properties/${b.property.id}`} className="relative size-20 shrink-0 overflow-hidden rounded-2xl bg-foam sm:size-32" tabIndex={-1} aria-hidden="true"><Photo src={b.property.cover} sizes="128px" first /></Link>
        <div className="min-w-0"><h1 className="text-2xl! sm:text-4xl!"><Link href={`/properties/${b.property.id}`} className="hover:text-sea">{b.property.title}</Link></h1><p className="mt-1 text-mute">{place(b.property)}</p><div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1"><Code code={b.code} /><span className="text-sm text-mute max-sm:hidden">Đặt lúc {dateTime(b.createdAt)}</span></div></div>
      </header>

      <section aria-label="Tình trạng đơn" className={`grid gap-5 rounded-3xl p-5 sm:p-6 ${urgent ? 'warm' : closed ? 'bg-foam' : 'bg-pale'}`}>
        <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4"><div className="max-w-[60ch]" role="status"><h2 className={urgent ? 'text-coral-ink' : ''}>{STATUS[b.status]}</h2><p className="mt-1">{nextStep(b)}</p></div>
          {b.status === 'PENDING_DEPOSIT' && guest && <div ref={payBox} className="grid justify-items-center gap-2 max-sm:w-full"><button type="button" className="btn-main w-full" data-ready="" disabled={busy} onClick={pay}>{busy ? 'Đang mở trang thanh toán…' : `Đặt cọc ${money(b.depositAmount)}`}</button><HoldClock until={b.holdExpiresAt} over={reload} /></div>}
          {call && <a className="btn-main max-sm:w-full" href={`tel:${call}`}>Gọi chủ nhà</a>}
          {main.length > 0 && <div className="flex flex-wrap gap-2">{main.map((a) => <button key={a} type="button" className="btn min-h-12!" disabled={busy} onClick={() => act(a)}>{ACTION[a]}</button>)}</div>}</div>
        <ol className="way" style={{ '--n': path.length } as React.CSSProperties}>{path.map((s, i) => <li key={s.text} data-state={s.state} aria-current={s.state === 'now' ? 'step' : undefined}><span className="way-dot">{s.state === 'done' ? <Tick /> : i + 1}</span><span><b className="block leading-tight">{s.text}</b><span className="text-sm text-mute">{s.at ? dateTime(s.at) : s.state === 'now' ? 'Bước tiếp theo' : ''}</span></span></li>)}</ol>
      </section>
      <ErrorNote text={error} />

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <div className="grid gap-5">
          <Box title="Chuyến đi">
            <div className="grid gap-3 sm:grid-cols-2">{([['Nhận phòng', b.checkIn], ['Trả phòng', b.checkOut]] as const).map(([name, iso]) => <div key={name} className="rounded-2xl bg-foam px-4 py-3"><p className="text-sm text-mute">{name}</p><p className="text-2xl font-bold">{date(iso)}</p><p className="first-letter:uppercase">{day(iso)}</p></div>)}</div>
            <p>{b.nights} đêm, {b.guests}&nbsp;khách{b.viewer !== 'GUEST' && `. Khách đặt lúc ${dateTime(b.createdAt)}`}</p>
            {b.note && <div className="border-l-4 border-turquoise pl-4"><p className="text-sm text-mute">Lời nhắn của khách</p><p className="break-words">{b.note}</p></div>}
          </Box>
          <Box title="Chi tiết tiền">
            <dl className="grid gap-3">
              <Line name={`Tiền phòng ${b.nights} đêm`}>{money(b.subtotal)}</Line>
              <Line name="Phí dọn dẹp">{b.cleaningFee ? money(b.cleaningFee) : 'Miễn phí'}</Line>
              <Line name="Tổng tiền" strong>{money(b.total)}</Line>
              <Line name={paid ? 'Đã đặt cọc' : 'Tiền cọc cần đặt'}>{money(paid || b.depositAmount)}</Line>
              {live && <Line name="Còn trả khi nhận phòng">{money(b.total - paid)}</Line>}
              {b.refundAmount > 0 && <Line name={b.status === 'REFUNDED' ? 'Đã hoàn cho khách' : 'Hoàn cho khách'}><b className="text-coral-ink">{money(b.refundAmount)}</b></Line>}
            </dl>
            {b.commission && <dl className="grid gap-3 rounded-2xl bg-foam px-4 py-3"><Line name={`Hoa hồng ${percent(b.commission.percent)}${b.commission.estimated ? ', dự kiến' : ''}`}>{money(b.commission.amount)}</Line><Line name="Chủ nhà thực nhận"><b>{money(b.commission.net)}</b></Line>{!b.commission.estimated && <Line name="Đối soát">{b.commission.settled ? 'Đã đối soát' : 'Chưa đối soát'}</Line>}</dl>}
          </Box>
          {b.viewer === 'ADMIN' && <Box title="Giao dịch thanh toán">{b.payments.length === 0 ? <p className="text-mute">Khách chưa mở cổng thanh toán lần nào.</p> : <ul className="grid gap-3">{b.payments.map((p) => <li key={p.id} className="flex flex-wrap justify-between gap-x-6 gap-y-1 border-line not-first:border-t not-first:pt-3"><span className="min-w-0"><b>{p.kind === 'REFUND' ? 'Hoàn tiền' : 'Tiền cọc'}</b>, {PAY[p.status] ?? p.status}<span className="block text-sm break-all text-mute">{dateTime(p.settledAt ?? p.createdAt)}, {GATE[p.provider ?? ''] ?? p.provider}{p.gatewayRef && `, mã giao dịch ${p.gatewayRef}`}</span></span><b className="whitespace-nowrap">{p.kind === 'REFUND' && '−'}{money(p.amount)}</b></li>)}</ul>}</Box>}
          {b.review ? <Box title="Đánh giá của khách"><p className="text-xl"><Stars n={b.review.rating} /></p><p className="break-words">{b.review.comment}</p></Box>
            : b.status === 'COMPLETED' && guest && <form onSubmit={review} className="panel grid gap-4"><h2 className="text-xl!">Đánh giá kỳ nghỉ</h2>
              <fieldset><legend className="label">Số sao</legend><div className="stars">{[5, 4, 3, 2, 1].map((n) => <label key={n}><input type="radio" name="rating" value={n} defaultChecked={n === 5} className="sr-only" /><Star className="size-7" /><span className="sr-only">{n} sao</span></label>)}</div></fieldset>
              <label><span className="label">Nhận xét</span><textarea className="field" name="comment" rows={3} required minLength={10} maxLength={2000} placeholder="Điều bạn thích, điều nên cải thiện" /></label>
              <button className="btn w-fit" disabled={busy}>Gửi đánh giá</button></form>}
        </div>

        <aside className="grid gap-5">
          <Box title="Liên hệ">{people.map(([role, p]) => <div key={role} className="flex items-center gap-3"><span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-act text-xl font-bold uppercase text-on-act">{p.fullName.trim().split(/\s+/).at(-1)?.[0]}</span><div className="min-w-0"><p className="text-sm text-mute">{role}</p><p className="font-semibold">{p.fullName}</p>{p.phone ? <a className="btn-quiet mt-1.5 gap-2" aria-label={`Gọi ${p.fullName}, ${p.phone}`} href={`tel:${p.phone}`}><svg viewBox="0 0 20 20" aria-hidden="true" className="size-4.5 text-sea" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"><path d="M4.500 3h2.700l1.300 3.500-1.700 1.300a10 10 0 0 0 5.400 5.400l1.300-1.700 3.500 1.300v2.700A1.500 1.500 0 0 1 15.500 17 12.500 12.500 0 0 1 3 4.500 1.500 1.500 0 0 1 4.500 3Z" /></svg>{p.phone}</a> : <p className="text-sm text-mute">Chưa có số điện thoại</p>}</div></div>)}</Box>
          {lost && <Box title="Lý do hủy"><p className="break-words">{lost.reason || 'Người hủy không ghi lý do.'}</p><p className="text-sm text-mute">{WHO[lost.by]} hủy lúc {dateTime(lost.createdAt)}{b.refundAmount > 0 && b.refundAmount < b.depositAmount ? `. Hoàn một nửa vì hủy trước ngày nhận phòng dưới 7 ngày` : ''}</p></Box>}
          {b.actions.includes('cancel') && <Box title="Cần thay đổi?">{guest && <ul className="grid gap-1.5"><li><b>Từ 7 ngày trước:</b> hoàn đủ cọc</li><li><b>Từ 3 đến 6 ngày:</b> hoàn một nửa</li><li><b>Dưới 3 ngày:</b> không hoàn cọc</li></ul>}{!guest && <p>Hủy từ phía {b.viewer === 'HOST' ? 'bạn' : 'web'} thì khách luôn được hoàn đủ cọc.</p>}<button type="button" className="btn-quiet w-fit text-coral-ink" disabled={busy} onClick={() => act('cancel')}>{ACTION.cancel}</button></Box>}
          <Box title="Lịch sử đơn"><ol className="grid gap-4">{[...b.events].reverse().map((e) => <li key={e.createdAt + e.to} className="border-l-4 border-turquoise pl-4"><b>{STATUS[e.to]}</b><span className="block text-sm text-mute">{dateTime(e.createdAt)}, {WHO[e.by]}</span>{e.reason && <span className="block break-words">{e.reason}</span>}</li>)}</ol></Box>
        </aside>
      </div>
      {b.status === 'PENDING_DEPOSIT' && guest && <div inert={!away} className={`fixed inset-x-0 bottom-0 z-10 bg-card px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-high transition-transform duration-200 sm:hidden ${away ? '' : 'translate-y-full'}`}><button type="button" className="btn-main w-full" disabled={busy} onClick={pay}>Đặt cọc {money(b.depositAmount)}</button></div>}
      {cancelling && <CancelDialog b={b} close={() => setCancelling(false)} done={(reason) => { setCancelling(false); void send('cancel', reason); }} />}
    </div>
  );
}
