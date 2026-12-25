'use client';
import { useParams, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Require } from '@/components/session';
import { ErrorNote } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { money } from '@/lib/format';
import { useLoad } from '@/lib/use-load';

function Mock() {
  const { ref } = useParams<{ ref: string }>();
  const router = useRouter();
  const { data, error: loadError } = useLoad<{ amount: number; status: string; bookingId: string; bookingCode: string }>(`/payments/mock/${ref}`);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function finish(success: boolean) {
    setBusy(true);
    try {
      const r = await api<{ bookingId: string }>(`/payments/mock/${ref}`, { body: { success } });
      router.replace(`/bookings/${r.bookingId}`);
    } catch (e) { setError(errorText(e)); setBusy(false); }
  }
  if (!data) return loadError ? <ErrorNote text={loadError} /> : <p className="text-mute">Đang tải…</p>;
  return (
    <div className="panel mx-auto mt-10 grid w-full max-w-md gap-4 shadow-mid">
      <h1>Cổng thanh toán giả lập</h1>
      <p>Trang này chỉ dùng để chạy thử, không có tiền thật được chuyển.</p>
      <p>Đơn {data.bookingCode}, tiền cọc <b>{money(data.amount)}</b></p>
      <ErrorNote text={error} />
      {data.status === 'PENDING' ? <div className="flex flex-wrap gap-2"><button className="btn" disabled={busy} onClick={() => finish(true)}>Giả lập thành công</button><button className="btn-quiet" disabled={busy} onClick={() => finish(false)}>Giả lập thất bại</button></div>
        : <button className="btn" onClick={() => router.replace(`/bookings/${data.bookingId}`)}>Giao dịch đã xử lý, về trang đơn</button>}
    </div>
  );
}
export default function Page() { return <Require><Mock /></Require>; }
