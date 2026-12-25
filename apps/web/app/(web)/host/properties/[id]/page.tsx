'use client';
import { Select } from '@/components/select';
import { useParams, useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { Require } from '@/components/session';
import { ErrorNote } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import type { Amenity, Media, Property } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const NUMBERS: [keyof Property, string, number, number | string][] = [
  ['bedrooms', 'Phòng ngủ', 1, 1], ['beds', 'Giường', 1, 1], ['bathrooms', 'Phòng tắm', 1, 1], ['maxGuests', 'Khách tối đa', 1, 1], ['areaM2', 'Diện tích (m²)', 10, 1],
  ['basePrice', 'Giá mỗi đêm (₫)', 50000, 1000], ['weekendPrice', 'Giá cuối tuần (₫)', 50000, 1000], ['cleaningFee', 'Phí dọn dẹp (₫)', 0, 1000], ['depositPercent', 'Đặt cọc (%)', 10, 1],
  ['latitude', 'Vĩ độ', -90, 'any'], ['longitude', 'Kinh độ', -180, 'any'],
];
const EMPTY = { beds: 1, bathrooms: 1, cleaningFee: 0, depositPercent: 30 } as Partial<Property>;

function Form({ initial, id }: { initial: Partial<Property>; id: string }) {
  const router = useRouter();
  const amenities = useLoad<Amenity[]>('/amenities');
  const [media, setMedia] = useState<Media[]>(initial.media ?? []);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const change = (i: number, patch: Partial<Media>) => setMedia(media.map((m, j) => (i === j ? { ...m, ...patch } : m)));

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) ?? '').trim();
    const body: Record<string, unknown> = { title: text('title'), description: text('description'), type: text('type'), address: text('address'), city: text('city'), amenities: f.getAll('amenities'), media: media.map(({ kind, url, caption }) => ({ kind, url: url.trim(), caption })) };
    for (const [key] of NUMBERS) body[key] = text(key) === '' ? null : Number(text(key));
    setBusy(true);
    try {
      await api(id === 'new' ? '/properties' : `/properties/${id}`, { method: id === 'new' ? 'POST' : 'PATCH', body });
      router.push('/host');
    } catch (err) { setError(errorText(err)); setBusy(false); }
  }
  return (
    <form onSubmit={submit} className="panel mx-auto mt-8 grid w-full max-w-3xl gap-5">
      <h1>{id === 'new' ? 'Đăng căn mới' : 'Sửa thông tin căn'}</h1>
      <label><span className="label">Tên căn</span><input className="field" name="title" required minLength={5} maxLength={120} defaultValue={initial.title} /></label>
      <label><span className="label">Mô tả</span><textarea className="field" name="description" rows={5} required minLength={20} maxLength={5000} defaultValue={initial.description} /></label>
      <div className="rise grid gap-3 sm:grid-cols-3">
        <Select label="Loại" name="type" defaultValue={initial.type} options={[{ value: 'HOMESTAY', label: 'Homestay' }, { value: 'VILLA', label: 'Villa' }]} />
        <label><span className="label">Thành phố</span><input className="field" name="city" required minLength={2} defaultValue={initial.city} /></label>
        <label><span className="label">Địa chỉ</span><input className="field" name="address" required minLength={5} defaultValue={initial.address} /></label>
        {NUMBERS.map(([key, label, min, step]) => <label key={key}><span className="label">{label}</span><input className="field" type="number" name={key} min={min} step={step} required={key !== 'weekendPrice'} defaultValue={(initial[key] as number | null) ?? ''} /></label>)}
      </div>
      <fieldset className="rise"><legend className="label">Tiện ích</legend><div className="grid grid-cols-2 gap-1.5 text-sm sm:grid-cols-3">{amenities.data?.map((a) => <label key={a.code} className="flex min-h-11 items-center gap-2"><input type="checkbox" name="amenities" value={a.code} defaultChecked={initial.amenities?.some((x) => x.code === a.code)} />{a.name}</label>)}</div></fieldset>
      <fieldset className="rise grid gap-2"><legend className="label">Ảnh, ảnh 360 độ, video (đường dẫn https)</legend>
        {media.map((m, i) => <div key={i} className="flex flex-wrap gap-2">
          <Select className="w-32" label="Loại" hideLabel value={m.kind} onChange={(v) => change(i, { kind: v as Media['kind'] })} options={[{ value: 'IMAGE', label: 'Ảnh' }, { value: 'PANORAMA', label: 'Ảnh 360°' }, { value: 'VIDEO', label: 'Video' }]} />
          <input aria-label="Đường dẫn" className="field flex-1" required value={m.url} onChange={(e) => change(i, { url: e.target.value })} placeholder="https://" />
          <button type="button" className="btn-quiet" onClick={() => setMedia(media.filter((_, j) => j !== i))}>Bỏ</button></div>)}
        <button type="button" className="btn-quiet w-fit" onClick={() => setMedia([...media, { kind: 'IMAGE', url: '', caption: '' }])}>Thêm ảnh hoặc video</button>
      </fieldset>
      <ErrorNote text={error || amenities.error} />
      <button className="btn w-fit" disabled={busy || !amenities.data}>{id === 'new' ? 'Gửi duyệt' : 'Lưu thay đổi'}</button>
    </form>
  );
}
function Edit() {
  const { id } = useParams<{ id: string }>();
  const { data, error } = useLoad<Property>(id === 'new' ? null : `/properties/${id}`);
  if (id === 'new') return <Form id={id} initial={EMPTY} />;
  return data ? <Form id={id} initial={data} /> : error ? <ErrorNote text={error} /> : <p className="text-mute">Đang tải…</p>;
}
export default function Page() { return <Require role="HOST"><Edit /></Require>; }
