'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Missing } from '@/components/missing';
import { Loading } from '@/components/ui';
import { useLoad } from '@/lib/use-load';

const TEXT: Record<string, [string, string]> = {
  PENDING: ['Đang chờ xác nhận', 'Cổng thanh toán chưa báo kết quả. Trang này tự cập nhật, bạn không cần trả tiền lại.'],
  SUCCEEDED: ['Thanh toán thành công', 'Khoản tiền đã được ghi nhận.'],
  FAILED: ['Thanh toán không thành công', 'Web chưa nhận được khoản tiền nào. Mở lại đơn để thử lần nữa. Nếu ngân hàng đã trừ tiền của bạn, hãy gọi cho chúng tôi để kiểm tra.'],
  NEEDS_REFUND: ['Bạn đã trả thừa một lần', 'Đơn này được thanh toán từ trước. Khoản vừa trả sẽ được hoàn lại.'],
};
const ICON: Record<string, [string, string]> = {
  PENDING: ['bg-pale text-ink', 'M12 7v5l3.5 2M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z'],
  SUCCEEDED: ['bg-act text-on-act', 'm6 12.5 4 4 8-9'],
  FAILED: ['bg-coral-soft text-coral-ink', 'M7 7l10 10M17 7 7 17'],
  NEEDS_REFUND: ['bg-pale text-ink', 'M4 9h11a5 5 0 0 1 0 10H9M4 9l4-4M4 9l4 4'],
};
function Result() {
  const { data, error, reload } = useLoad<{ status: string; bookingId: string | null }>(`/payments/vnpay/return?${useSearchParams()}`);
  const [tries, setTries] = useState(0);
  const waiting = data?.status === 'PENDING';
  useEffect(() => {
    if (!waiting || tries > 20) return;
    const t = setTimeout(() => { setTries(tries + 1); reload(); }, 3000);
    return () => clearTimeout(t);
  }, [waiting, tries, reload]);
  if (!data) return error ? <Missing title="Chưa đọc được kết quả" text="Liên kết này không còn đọc được kết quả thanh toán. Nếu bạn đã trả tiền, hãy mở lại đơn để xem trạng thái."><Link className="btn" href="/bookings">Xem đơn của tôi</Link></Missing> : <div className="pt-8"><Loading rows={3} /></div>;
  const status = TEXT[data.status] ? data.status : 'PENDING';
  const [title, body] = TEXT[status]!;
  const [tone, path] = ICON[status]!;
  const failed = status === 'FAILED';
  return (
    <div className="panel mx-auto mt-10 grid w-full max-w-md justify-items-center gap-4 py-10! text-center shadow-mid" aria-live="polite">
      <span className={`grid size-18 place-items-center rounded-full ${tone}`}><svg viewBox="0 0 24 24" aria-hidden="true" className="size-9" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d={path} /></svg></span>
      <h1 className="text-3xl!">{title}</h1><p className="max-w-[38ch]">{body}</p>
      <Link className={failed ? 'btn-go' : 'btn'} href={data.bookingId ? `/bookings/${data.bookingId}` : '/host'}>{!data.bookingId ? 'Về trang chủ nhà' : failed ? 'Mở đơn để thử lại' : 'Xem đơn'}</Link>
    </div>
  );
}
export default function Page() { return <Suspense><Result /></Suspense>; }
