'use client';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useState } from 'react';
import { AdminHead } from '@/components/admin-shell';
import { HomeForm } from '@/components/home-form';
import { ErrorNote, HomeTag, Loading } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import type { HostRow, Property } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

function New() {
  const { data, error } = useLoad<HostRow[]>('/admin/hosts');
  return <><AdminHead title="Thêm căn" text="Mỗi căn thuộc về một chủ nhà. Muốn thêm nhiều căn một lúc thì nhập từ Excel."><Link className="btn-quiet" href="/admin/import">Nhập từ Excel</Link></AdminHead>{data ? <HomeForm hosts={data} back="/admin/homes" /> : error ? <ErrorNote text={error} /> : <Loading />}</>;
}
function Edit({ id }: { id: string }) {
  const { data, error: loadError, setData } = useLoad<Property>(`/properties/${id}`);
  const [error, setError] = useState('');
  async function status(to: Property['status']) { try { await api(`/admin/properties/${id}/status`, { method: 'PATCH', body: { status: to } }); setError(''); setData((p) => p && { ...p, status: to }); } catch (e) { setError(errorText(e)); } }
  if (!data) return loadError ? <ErrorNote text={loadError} /> : <Loading />;
  return (
    <>
      <AdminHead title={data.title} text={<span className="flex flex-wrap items-center gap-3"><HomeTag status={data.status} />Thuộc về {data.host.fullName}</span>}>
        <Link className="btn-quiet" href={`/properties/${id}`}>Xem trang khách thấy</Link>
        {data.status === 'PENDING' && <button type="button" className="btn-quiet" onClick={() => status('REJECTED')}>Từ chối</button>}
        {data.status === 'APPROVED' ? <button type="button" className="btn-quiet" onClick={() => status('HIDDEN')}>Ẩn căn</button> : <button type="button" className="btn" onClick={() => status('APPROVED')}>{data.status === 'PENDING' ? 'Duyệt' : 'Hiện lại'}</button>}
      </AdminHead>
      <ErrorNote text={error} />
      <HomeForm key={data.id} initial={data} back="/admin/homes" saved={(p) => setData((now) => now && { ...now, title: p.title })} />
    </>
  );
}
export default function Page() { const { id } = useParams<{ id: string }>(); return id === 'new' ? <New /> : <Edit id={id} />; }
