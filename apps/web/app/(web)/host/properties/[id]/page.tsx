'use client';
import { useParams } from 'next/navigation';
import { HomeForm } from '@/components/home-form';
import { Require } from '@/components/session';
import { ErrorNote } from '@/components/ui';
import type { Property } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

function Edit() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useLoad<Property>(id === 'new' ? null : `/properties/${id}`);
  return (
    <div className="mx-auto grid w-full max-w-4xl gap-5 pt-8"><h1>{id === 'new' ? 'Đăng căn mới' : 'Sửa thông tin căn'}</h1>
      {id === 'new' ? <HomeForm back="/host" /> : data ? <HomeForm key={data.id} initial={data} back="/host" /> : error ? <ErrorNote text={error} /> : <div className="wait h-96" />}</div>
  );
}
export default function Page() { return <Require role="HOST"><Edit /></Require>; }
