'use client';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Require } from '@/components/session';
import { Missing } from '@/components/missing';
import { ErrorNote, Loading } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { money } from '@/lib/format';
import { useLoad } from '@/lib/use-load';

function Mock() {
  const { ref } = useParams<{ ref: string }>();
  const router = useRouter();
  const { data, error: loadError } = useLoad<{ amount: number; status: string; bookingId: string | null; code: string }>(`/payments/mock/${ref}`);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const back = data?.bookingId ? `/bookings/${data.bookingId}` : '/host';
  async function finish(success: boolean) {
    setBusy(true);
    try {
      await api(`/payments/mock/${ref}`, { body: { success } });
      router.replace(back);
    } catch (e) { setError(errorText(e)); setBusy(false); }
  }
  if (!data) return loadError ? <Missing title="Không mở được giao dịch" text={loadError} /> : <div className="pt-8"><Loading rows={3} /></div>;
  return (
    <div className="panel mx-auto mt-10 grid w-full max-w-md gap-4 shadow-mid">
      <h1>Cổng thanh toán giả lập</h1>
      <p>Trang này chỉ dùng để chạy thử, không có tiền thật được chuyển.</p>
      <div className="rounded-2xl bg-foam p-4">
        <p className="text-sm text-mute">{data.bookingId ? 'Tiền cọc' : 'Tiền quảng cáo'} cho đơn {data.code}</p>
        <p className="mt-1 text-3xl font-bold">{money(data.amount)}</p>
      </div>
      <ErrorNote text={error} />
      {data.status === 'PENDING' ? <div className="grid gap-3"><button className="btn-main" data-ready="" disabled={busy} onClick={() => finish(true)}>{busy ? 'Đang xử lý…' : `Trả ${money(data.amount)} (giả lập)`}</button><button className="btn-quiet" disabled={busy} onClick={() => finish(false)}>Thử trường hợp thanh toán thất bại</button></div>
        : <button className="btn" onClick={() => router.replace(back)}>Giao dịch đã xử lý, quay lại</button>}
    </div>
  );
}
export default function Page() { return <Require><Mock /></Require>; }
