'use client';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AdminHead } from '@/components/admin-shell';
import { HomeForm } from '@/components/home-form';
import { ErrorNote, HomeTag, Loading } from '@/components/ui';
import { errorText } from '@/lib/api';
import { type HomeAction, removeHomes, setStatus } from '@/lib/homes';
import type { HostRow, Property } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

function New() {
  const from = useSearchParams().get('from');
  const { data, error: hostError } = useLoad<HostRow[]>('/admin/hosts');
  const twin = useLoad<Property>(from ? `/properties/${from}` : null);
  const error = hostError || twin.error;
  return <><AdminHead title={twin.data ? `Nhân bản ${twin.data.title}` : 'Thêm căn'} text={from ? 'Mọi thông tin đã được chép sang, trừ tên và ảnh. Đặt tên mới, sửa chỗ khác nhau rồi lưu.' : 'Mỗi căn thuộc về một chủ nhà. Muốn thêm nhiều căn một lúc thì nhập từ Excel.'}><Link className="btn-quiet" href="/admin/import">Nhập từ Excel</Link></AdminHead>{data && (!from || twin.data) ? <HomeForm key={from} hosts={data} from={twin.data ?? undefined} back="/admin/homes" /> : error ? <ErrorNote text={error} /> : <Loading />}</>;
}
function Edit({ id }: { id: string }) {
  const { data, error: loadError, setData } = useLoad<Property>(`/properties/${id}`);
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const router = useRouter();
  async function status(to: HomeAction) { try { const said = await setStatus([data!], to); if (said) { setNote(said); setData((p) => p && { ...p, status: to }); } setError(''); } catch (e) { setError(errorText(e)); } }
  async function remove() {
    try {
      const r = await removeHomes([data!]);
      if (r?.gone) router.replace('/admin/homes');
      else if (r) { setNote(r.note); setData((p) => p && { ...p, status: 'HIDDEN' }); }
      setError('');
    } catch (e) { setError(errorText(e)); }
  }
  if (!data) return loadError ? <ErrorNote text={loadError} /> : <Loading />;
  return (
    <>
      <AdminHead title={data.title} text={<span className="flex flex-wrap items-center gap-3"><HomeTag status={data.status} />Thuộc về {data.host.fullName}</span>}>
        <Link className="btn-quiet" href={`/properties/${id}`}>Xem trang khách thấy</Link>
        <Link className="btn-quiet" href={`/admin/homes/new?from=${id}`}>Nhân bản</Link>
        <button type="button" className="btn-quiet text-coral-ink" onClick={remove}>Xóa căn</button>
        {data.status === 'PENDING' && <button type="button" className="btn-quiet" onClick={() => status('REJECTED')}>Từ chối</button>}
        {data.status === 'APPROVED' ? <button type="button" className="btn-quiet" onClick={() => status('HIDDEN')}>Ẩn căn</button> : <button type="button" className="btn" onClick={() => status('APPROVED')}>{data.status === 'PENDING' ? 'Duyệt' : 'Hiện lại'}</button>}
      </AdminHead>
      <ErrorNote text={error} />
      {note && <p role="status" className="mb-4 rounded-2xl bg-pale px-4 py-3 font-medium">{note}</p>}
      <HomeForm key={data.id} initial={data} back="/admin/homes" saved={(p) => setData((now) => now && { ...now, title: p.title })} />
    </>
  );
}
export default function Page() { const { id } = useParams<{ id: string }>(); return id === 'new' ? <Suspense><New /></Suspense> : <Edit id={id} />; }
