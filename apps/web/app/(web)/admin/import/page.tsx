'use client';
import Link from 'next/link';
import { useState } from 'react';
import { AdminHead } from '@/components/admin-shell';
import { ErrorNote } from '@/components/ui';
import { api, ApiError, errorText } from '@/lib/api';
import type { ImportPlan, RowAction } from '@/lib/types';

const ACTION: Record<RowAction, [string, string]> = { error: ['Có lỗi', 'bg-coral-soft text-coral-ink'], create: ['Thêm mới', 'bg-pale text-ink'], update: ['Sửa', 'bg-pale text-ink'], skip: ['Bỏ qua', 'bg-foam text-mute'], same: ['Không đổi', 'bg-foam text-mute'] };
const ORDER: RowAction[] = ['error', 'create', 'update', 'skip', 'same'];
const SHOW = 100;
interface Done { created: number; updated: number; skipped: number; failed: number }

const Step = ({ n, title, children }: { n: number; title: string; children: React.ReactNode }) => <section className="panel grid gap-4"><h2 className="flex items-center gap-3 text-xl!"><span className="grid size-9 shrink-0 place-items-center rounded-full bg-act text-lg text-on-act">{n}</span>{title}</h2>{children}</section>;

export default function Page() {
  const [file, setFile] = useState<File | null>(null);
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [done, setDone] = useState<Done | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [over, setOver] = useState(false);
  const [only, setOnly] = useState<RowAction | ''>('');
  const [skip, setSkip] = useState(false);
  const [publish, setPublish] = useState(true);
  const [more, setMore] = useState(SHOW);

  async function preview(f: File | null | undefined, why = '') {
    if (!f) return;
    setFile(f); setPlan(null); setDone(null); setError(why); setBusy('preview'); setOnly(''); setMore(SHOW);
    const form = new FormData();
    form.set('file', f);
    try { const p = await api<ImportPlan>('/admin/import/preview', { body: form }); setPlan(p); if (p.totals.error) setOnly('error'); } catch (e) { setError(errorText(e)); }
    setBusy('');
  }
  async function commit() {
    if (!file || !plan) return;
    setBusy('commit'); setError('');
    const form = new FormData();
    for (const [k, v] of Object.entries({ digest: plan.digest, skipErrors: String(skip), publish: String(publish) })) form.set(k, v);
    form.set('file', file);
    try { setDone(await api<Done>('/admin/import/commit', { body: form })); setPlan(null); setBusy(''); } catch (e) {
      // Dữ liệu trên web đổi từ lúc xem trước: đọc lại để quản trị viên xem lần nữa
      if (e instanceof ApiError && e.status === 409) return preview(file, errorText(e));
      setError(errorText(e)); setBusy('');
    }
  }
  const t = plan?.totals;
  const work = t ? t.create + t.update : 0;
  const rows = plan?.rows.filter((r) => !only || r.action === only) ?? [];
  return (
    <>
      <AdminHead title="Nhập từ Excel" text="Thêm hoặc sửa nhiều căn một lúc. Bạn luôn được xem trước, chưa có gì thay đổi cho tới khi bấm nhập." />
      <div className="grid gap-5">
        <Step n={1} title="Chuẩn bị tệp">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="grid content-start justify-items-start gap-3"><p><b>Thêm căn mới.</b> Tệp mẫu có sẵn các cột, trang hướng dẫn, danh sách tiện ích và email chủ nhà.</p><a className="btn" href="/api/admin/import/template" download>Tải tệp mẫu</a></div>
            <div className="grid content-start justify-items-start gap-3"><p><b>Sửa căn đang có.</b> Tải dữ liệu hiện tại, sửa trong Excel rồi nhập lại. Ô để trống được giữ nguyên giá trị cũ.</p><a className="btn-quiet" href="/api/admin/import/export" download>Tải dữ liệu hiện tại</a></div>
          </div>
        </Step>
        <Step n={2} title="Chọn tệp và xem trước">
          <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void preview(e.dataTransfer.files[0]); }} className={`grid justify-items-center gap-3 rounded-2xl border-2 border-dashed p-6 text-center ${over ? 'border-sea bg-pale' : 'border-cadet bg-foam'}`}>
            <p>{file ? <>Đang xem tệp <b className="break-all">{file.name}</b></> : <><b>Kéo tệp vào đây</b> hoặc chọn từ máy. Nhận .xlsx và .csv, tối đa 2.000 dòng.</>}</p>
            <label className={`${file ? 'btn-quiet' : 'btn'} cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-ink`}>{file ? 'Chọn tệp khác' : 'Chọn tệp'}<input type="file" accept=".xlsx,.csv" className="sr-only" onChange={(e) => { void preview(e.target.files?.[0]); e.target.value = ''; }} /></label>
          </div>
          <p role="status" className={busy === 'preview' ? '' : 'sr-only'}>{busy === 'preview' ? 'Đang đọc tệp…' : ''}</p>
          <ErrorNote text={error} />
          {plan && t && <>
            <div role="group" aria-label="Lọc dòng" className="flex flex-wrap gap-2"><button type="button" className="chip border border-line shadow-none!" aria-pressed={!only} onClick={() => setOnly('')}>Mọi dòng {plan.rows.length}</button>{ORDER.filter((a) => t[a]).map((a) => <button key={a} type="button" className="chip border border-line shadow-none!" aria-pressed={only === a} onClick={() => setOnly(a)}>{ACTION[a][0]} {t[a]}</button>)}</div>
            {plan.ignored.length > 0 && <p className="text-mute">Cột không dùng tới, đã bỏ qua: {plan.ignored.join(', ')}</p>}
            <table className="data shadow-none! ring-1 ring-line"><thead><tr><th className="num">Dòng</th><th>Căn nhà</th><th>Kết quả</th><th>Chi tiết</th></tr></thead><tbody>{rows.slice(0, more).map((r) => (
              <tr key={r.line}><td data-label="Dòng trong Excel" className="num">{r.line}</td><td><span><b>{r.title || 'Chưa có tên'}</b><span className="block text-sm text-mute">{[r.city, r.host].filter(Boolean).join(', ')}</span></span></td>
                <td data-label="Kết quả"><span className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap ${ACTION[r.action][1]}`}>{ACTION[r.action][0]}</span></td>
                <td><span className="grid gap-1 text-sm">{r.problems.map((p) => <span key={p} className={r.action === 'error' ? 'text-coral-ink' : ''}>{p}</span>)}{r.changes.map((c) => <span key={c.label}><b>{c.label}:</b> <s className="text-mute">{c.from || 'trống'}</s> thành <span className="break-words">{c.to || 'trống'}</span></span>)}{r.warnings.map((w) => <span key={w} className="text-mute">Nên xem lại: {w}</span>)}</span></td></tr>))}</tbody></table>
            {rows.length > more && <button type="button" className="btn-quiet w-fit" onClick={() => setMore(more + 200)}>Xem thêm, còn {rows.length - more} dòng</button>}
          </>}
        </Step>
        {plan && t && <Step n={3} title="Nhập vào web">
          {work === 0 ? <p>Không có dòng nào để nhập. {t.error ? 'Sửa các dòng có lỗi trong Excel, lưu lại rồi chọn tệp lần nữa.' : 'Mọi dòng đều đã có trên web.'}</p> : <>
            {t.create > 0 && <label className="flex cursor-pointer items-start gap-2.5"><input type="checkbox" className="mt-0.5" checked={publish} onChange={(e) => setPublish(e.target.checked)} /><span>Cho khách thấy ngay {t.create} căn mới<span className="block text-sm text-mute">Bỏ chọn thì các căn nằm ở mục Chờ duyệt để bạn xem lại từng căn.</span></span></label>}
            {t.error > 0 && <label className="flex cursor-pointer items-start gap-2.5"><input type="checkbox" className="mt-0.5" checked={skip} onChange={(e) => setSkip(e.target.checked)} /><span>Bỏ qua {t.error} dòng có lỗi, chỉ nhập các dòng đúng<span className="block text-sm text-mute">Bạn sửa các dòng lỗi rồi nhập lại cùng tệp này sau, căn đã nhập không bị trùng.</span></span></label>}
            <button type="button" className="btn w-fit" disabled={!!busy || (t.error > 0 && !skip)} onClick={commit}>{busy === 'commit' ? 'Đang nhập…' : [t.create && `Thêm ${t.create} căn`, t.update && `${t.create ? 'sửa' : 'Sửa'} ${t.update} căn`].filter(Boolean).join(', ')}</button>
          </>}
        </Step>}
        {done && <section role="status" className="panel grid justify-items-start gap-3"><h2 className="text-xl!">Đã nhập xong</h2><p>{[done.created && `Thêm mới ${done.created} căn`, done.updated && `sửa ${done.updated} căn`, done.skipped && `bỏ qua ${done.skipped} dòng trùng`, done.failed && `${done.failed} dòng lỗi chưa nhập`].filter(Boolean).join(', ').replace(/^./, (c) => c.toUpperCase())}.</p><div className="flex flex-wrap gap-2"><Link className="btn" href="/admin/homes">Xem danh sách căn</Link><Link className="btn-quiet" href="/admin/rules">Kiểm tra hệ chuyên gia</Link></div></section>}
      </div>
    </>
  );
}
