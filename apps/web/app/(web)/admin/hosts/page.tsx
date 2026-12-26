'use client';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { AdminHead } from '@/components/admin-shell';
import { Empty, ErrorNote, Loading } from '@/components/ui';
import { api, ApiError, errorText } from '@/lib/api';
import { ask } from '@/lib/ask';
import { date } from '@/lib/format';
import type { HostRow } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

function Form({ item, done, close }: { item?: HostRow; done: (name: string) => void; close: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    const phone = f.phone?.replace(/\D/g, '');
    try { await api(item ? `/admin/hosts/${item.id}` : '/admin/hosts', { method: item ? 'PATCH' : 'POST', body: { email: f.email, fullName: f.fullName, ...(item ? { phone: phone || null } : { password: f.password, ...(phone && { phone }) }) } }); done(f.fullName!); } catch (err) { setError(err instanceof ApiError ? err.list.join('. ') : errorText(err)); setBusy(false); }
  }
  return (
    <form onSubmit={save} className="panel mb-5 grid gap-4"><h2 className="text-xl!">{item ? `Sửa ${item.fullName}` : 'Thêm chủ nhà'}</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label><span className="label">Họ tên</span><input className="field" name="fullName" defaultValue={item?.fullName} autoFocus required minLength={2} maxLength={80} autoComplete="off" /></label>
        <label><span className="label">Email đăng nhập</span><input className="field" type="email" name="email" defaultValue={item?.email} required autoComplete="off" />{item && <span className="mt-1 block text-sm text-mute">Đổi email thì chủ nhà đăng nhập bằng email mới, mật khẩu giữ nguyên.</span>}</label>
        <label><span className="label">Số điện thoại (không bắt buộc)</span><input className="field" name="phone" defaultValue={item?.phone ?? ''} inputMode="tel" autoComplete="off" /></label>
        {!item && <label><span className="label">Mật khẩu tạm</span><input className="field" name="password" type="password" required minLength={8} autoComplete="new-password" /><span className="mt-1 block text-sm text-mute">Từ 8 ký tự. Gửi riêng cho chủ nhà để họ đăng nhập.</span></label>}
      </div>
      <ErrorNote text={error} /><div className="flex gap-2"><button className="btn" disabled={busy}>{item ? 'Lưu' : 'Tạo tài khoản'}</button><button type="button" className="btn-quiet" onClick={close}>Hủy</button></div>
    </form>
  );
}
export default function Page() {
  const { data, error, reload } = useLoad<HostRow[]>('/admin/hosts', true);
  const [open, setOpen] = useState<HostRow | 'new' | null>(null);
  const [note, setNote] = useState('');
  const [failed, setFailed] = useState('');
  const item = open === 'new' ? undefined : (open ?? undefined);
  function edit(h: HostRow | 'new') { setOpen(h); setNote(''); setFailed(''); scrollTo({ top: 0 }); }
  async function remove(h: HostRow) {
    setNote(''); setFailed('');
    if (!(await ask(`Xóa tài khoản ${h.fullName}? Tài khoản này chưa có căn nào. Xóa rồi thì không lấy lại được.`, 'Xóa tài khoản', { danger: true }))) return;
    try { await api(`/admin/hosts/${h.id}`, { method: 'DELETE' }); setNote(`Đã xóa tài khoản ${h.fullName}`); reload(); } catch (e) { setFailed(errorText(e)); }
  }
  return (
    <>
      <AdminHead title="Chủ nhà" text="Mỗi căn phải thuộc về một chủ nhà. Chủ nhà cũng tự đăng ký được trên web.">{!open && <button type="button" className="btn" onClick={() => edit('new')}>Thêm chủ nhà</button>}</AdminHead>
      {open && <Form key={item?.id ?? 'new'} item={item} close={() => setOpen(null)} done={(name) => { setOpen(null); setNote(item ? `Đã lưu ${name}` : `Đã tạo tài khoản cho ${name}`); reload(); }} />}
      {note && <p role="status" className="mb-4 rounded-2xl bg-pale px-4 py-3 font-medium">{note}</p>}
      <ErrorNote text={failed || error} />
      {!data ? !error && <Loading /> : !data.length ? <Empty text="Chưa có chủ nhà nào. Cần có ít nhất một chủ nhà trước khi thêm căn." />
        : <table className="data"><thead><tr><th>Họ tên</th><th>Liên hệ</th><th className="num">Số căn</th><th>Tham gia</th><th><span className="sr-only">Thao tác</span></th></tr></thead><tbody>{data.map((h) => (
          <tr key={h.id}><td><b>{h.fullName}</b>{!h.active && <span className="ml-2 text-sm text-coral-ink">Đang khóa</span>}</td><td data-label="Liên hệ"><span className="break-all">{h.email}{h.phone && <span className="block text-sm text-mute">{h.phone}</span>}</span></td>
            <td data-label="Số căn" className="num">{h.homes ? <Link className="-my-3 inline-flex min-h-11 min-w-11 items-center justify-end underline decoration-cadet underline-offset-4 hover:text-sea" aria-label={`Xem ${h.homes} căn của ${h.fullName}`} href={`/admin/homes?q=${encodeURIComponent(h.email)}`}>{h.homes}</Link> : 0}</td><td data-label="Tham gia">{date(h.createdAt)}</td>
            <td><span className="flex justify-end gap-1.5"><button type="button" className="btn-quiet min-h-10!" aria-label={`Sửa ${h.fullName}`} onClick={() => edit(h)}>Sửa</button>{!h.homes && <button type="button" className="btn-quiet min-h-10! text-coral-ink" aria-label={`Xóa ${h.fullName}`} onClick={() => remove(h)}>Xóa</button>}</span></td></tr>))}</tbody></table>}
    </>
  );
}
