'use client';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { ErrorNote } from '@/components/ui';
import { useLoad } from '@/lib/use-load';

const TEXT: Record<string, [string, string]> = {
  PENDING: ['Đang chờ xác nhận', 'Cổng thanh toán chưa báo kết quả. Trang này tự cập nhật, bạn không cần trả tiền lại.'],
  SUCCEEDED: ['Thanh toán thành công', 'Khoản tiền đã được ghi nhận.'],
  FAILED: ['Thanh toán không thành công', 'Bạn chưa bị trừ tiền. Mở lại đơn để thử lần nữa.'],
  NEEDS_REFUND: ['Bạn đã trả thừa một lần', 'Đơn này được thanh toán từ trước. Khoản vừa trả sẽ được hoàn lại.'],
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
  if (!data) return error ? <ErrorNote text={error} /> : <p className="text-mute">Đang tải…</p>;
  const [title, body] = TEXT[data.status] ?? TEXT.PENDING!;
  return <div className="panel mx-auto mt-10 grid w-full max-w-md gap-4 shadow-mid" aria-live="polite"><h1>{title}</h1><p>{body}</p><Link className="btn w-fit" href={data.bookingId ? `/bookings/${data.bookingId}` : '/host'}>{data.bookingId ? 'Xem đơn' : 'Về trang chủ nhà'}</Link></div>;
}
export default function Page() { return <Suspense><Result /></Suspense>; }
