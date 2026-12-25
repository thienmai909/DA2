'use client';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { AdminHead } from '@/components/admin-shell';
import { Empty, ErrorNote, Loading } from '@/components/ui';
import { api, ApiError, errorText } from '@/lib/api';
import { date } from '@/lib/format';
import type { HostRow } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

function Form({ done, close }: { done: (name: string) => void; close: () => void }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    setBusy(true);
    try { await api('/admin/hosts', { body: { email: f.email, fullName: f.fullName, password: f.password, ...(f.phone && { phone: f.phone.replace(/\D/g, '') }) } }); done(f.fullName!); } catch (err) { setError(err instanceof ApiError ? err.list.join('. ') : errorText(err)); setBusy(false); }
  }
  return (
    <form onSubmit={save} className="panel mb-5 grid gap-4"><h2 className="text-xl!">Thêm chủ nhà</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <label><span className="label">Họ tên</span><input className="field" name="fullName" autoFocus required minLength={2} maxLength={80} autoComplete="off" /></label>
        <label><span className="label">Email đăng nhập</span><input className="field" type="email" name="email" required autoComplete="off" /></label>
        <label><span className="label">Số điện thoại (không bắt buộc)</span><input className="field" name="phone" inputMode="tel" autoComplete="off" /></label>
        <label><span className="label">Mật khẩu tạm</span><input className="field" name="password" type="password" required minLength={8} autoComplete="new-password" /><span className="mt-1 block text-sm text-mute">Từ 8 ký tự. Gửi riêng cho chủ nhà để họ đăng nhập.</span></label>
      </div>
      <ErrorNote text={error} /><div className="flex gap-2"><button className="btn" disabled={busy}>Tạo tài khoản</button><button type="button" className="btn-quiet" onClick={close}>Hủy</button></div>
    </form>
  );
}
export default function Page() {
  const { data, error, reload } = useLoad<HostRow[]>('/admin/hosts', true);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  return (
    <>
      <AdminHead title="Chủ nhà" text="Mỗi căn phải thuộc về một chủ nhà. Chủ nhà cũng tự đăng ký được trên web.">{!open && <button type="button" className="btn" onClick={() => { setOpen(true); setNote(''); }}>Thêm chủ nhà</button>}</AdminHead>
      {open && <Form close={() => setOpen(false)} done={(name) => { setOpen(false); setNote(`Đã tạo tài khoản cho ${name}`); reload(); }} />}
      {note && <p role="status" className="mb-4 rounded-2xl bg-pale px-4 py-3 font-medium">{note}</p>}
      <ErrorNote text={error} />
      {!data ? !error && <Loading /> : !data.length ? <Empty text="Chưa có chủ nhà nào. Cần có ít nhất một chủ nhà trước khi thêm căn." />
        : <table className="data"><thead><tr><th>Họ tên</th><th>Liên hệ</th><th className="num">Số căn</th><th>Tham gia</th></tr></thead><tbody>{data.map((h) => (
          <tr key={h.id}><td><b>{h.fullName}</b>{!h.active && <span className="ml-2 text-sm text-coral-ink">Đang khóa</span>}</td><td data-label="Liên hệ"><span className="break-all">{h.email}{h.phone && <span className="block text-sm text-mute">{h.phone}</span>}</span></td>
            <td data-label="Số căn" className="num">{h.homes ? <Link className="-my-3 inline-flex min-h-11 min-w-11 items-center justify-end underline decoration-cadet underline-offset-4 hover:text-sea" aria-label={`Xem ${h.homes} căn của ${h.fullName}`} href={`/admin/homes?q=${encodeURIComponent(h.email)}`}>{h.homes}</Link> : 0}</td><td data-label="Tham gia">{date(h.createdAt)}</td></tr>))}</tbody></table>}
    </>
  );
}
