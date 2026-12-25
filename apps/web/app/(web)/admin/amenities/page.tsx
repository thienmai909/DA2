'use client';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { AdminHead } from '@/components/admin-shell';
import { Suggest } from '@/components/suggest';
import { ErrorNote, Loading } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { ask } from '@/lib/ask';
import type { AmenityRow } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

function Form({ item, groups, done, close }: { item?: AmenityRow; groups: string[]; done: () => void; close: () => void }) {
  const [name, setName] = useState(item?.name ?? '');
  const [group, setGroup] = useState(item?.group ?? '');
  const [error, setError] = useState('');
  async function save(e: FormEvent) {
    e.preventDefault();
    try { await api(item ? `/admin/amenities/${item.code}` : '/admin/amenities', { method: item ? 'PATCH' : 'POST', body: { name, group } }); done(); } catch (err) { setError(errorText(err)); }
  }
  return (
    <form onSubmit={save} className="grid gap-3">
      <div className="grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <label><span className="label">Tên tiện ích</span><input className="field" autoFocus required minLength={2} maxLength={40} value={name} onChange={(e) => setName(e.target.value)} /></label>
        <div><label className="label" htmlFor="nhom">Nhóm</label><Suggest id="nhom" required minLength={2} maxLength={40} value={group} options={groups} onChange={setGroup} /></div>
        <div className="flex gap-2"><button className="btn">{item ? 'Lưu' : 'Thêm'}</button><button type="button" className="btn-quiet" onClick={close}>Hủy</button></div>
      </div>
      <ErrorNote text={error} />
    </form>
  );
}
export default function Page() {
  const { data, error: loadError, reload } = useLoad<AmenityRow[]>('/admin/amenities', true);
  const [open, setOpen] = useState('');
  const [error, setError] = useState('');
  const done = () => { setOpen(''); reload(); };
  async function remove(a: AmenityRow) {
    if (!(await ask(`Xóa tiện ích ${a.name}? Chưa căn nào và chưa luật nào dùng tới tiện ích này.`, 'Xóa tiện ích'))) return;
    try { await api(`/admin/amenities/${a.code}`, { method: 'DELETE' }); setError(''); reload(); } catch (e) { setError(errorText(e)); }
  }
  const groups = [...new Set(data?.map((a) => a.group))];
  return (
    <>
      <AdminHead title="Tiện ích" text="Danh sách dùng chung cho biểu mẫu căn nhà, tệp Excel, bộ lọc tìm kiếm và hệ chuyên gia.">{open !== 'new' && <button type="button" className="btn" onClick={() => setOpen('new')}>Thêm tiện ích</button>}</AdminHead>
      {open === 'new' && <div className="panel mb-5"><Form groups={groups} done={done} close={() => setOpen('')} /><p className="mt-3 text-sm text-mute">Thêm xong, tiện ích có ngay trong biểu mẫu và bộ lọc. Muốn hệ chuyên gia ưu tiên tiện ích này thì thêm luật ở mục <Link className="text-sea underline underline-offset-4" href="/admin/rules">Hệ chuyên gia</Link>.</p></div>}
      <ErrorNote text={error || loadError} />
      {!data ? !loadError && <Loading /> : <div className="grid gap-6">{groups.map((g) => <section key={g} aria-label={g}><h2 className="mb-2 text-xl!">{g}</h2>
        <ul className="rounded-[20px] bg-card shadow-low">{data.filter((a) => a.group === g).map((a) => (
          <li key={a.code} className="border-line px-4 py-3 not-first:border-t">{open === a.code ? <Form item={a} groups={groups} done={done} close={() => setOpen('')} /> : <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2">
            <p className="min-w-0"><b>{a.name}</b><span className="block text-sm text-mute">{a.homes ? `${a.homes} căn có` : 'Chưa căn nào có'}, {a.rules.length ? `luật ${a.rules.join(', ')}` : 'chưa có luật nào dùng'}</span></p>
            <span className="flex gap-1.5"><button type="button" className="btn-quiet min-h-10!" onClick={() => setOpen(a.code)}>Đổi tên</button>{!a.homes && !a.rules.length && <button type="button" className="btn-quiet min-h-10! text-coral-ink" onClick={() => remove(a)}>Xóa</button>}</span></div>}</li>))}</ul></section>)}</div>}
    </>
  );
}
