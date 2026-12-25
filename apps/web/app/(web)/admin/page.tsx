'use client';
import { Select } from '@/components/select';
import { ask } from '@/lib/ask';
import Link from 'next/link';
import { type FormEvent, useState } from 'react';
import { AdminAds } from '@/components/ads';
import { Commission, LedgerView, Logs } from '@/components/money-admin';
import { BookingList } from '@/components/booking-list';
import { Require } from '@/components/session';
import { ErrorNote } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { PROPERTY_STATUS } from '@/lib/format';
import type { Property } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

interface Rule { id: string; code: string; name: string; kind: 'INFER' | 'HARD' | 'SOFT'; salience: number; conditions: unknown; actions: unknown; enabled: boolean; missingFacts: string[] }
interface RuleData { rules: Rule[]; vocabulary: { inputFacts: string[]; fields: Record<string, string>; operators: string[] } }
const KIND = { INFER: 'Suy diễn', HARD: 'Luật cứng (loại căn)', SOFT: 'Luật mềm (cộng điểm)' };
const BLANK: Rule = { id: '', code: '', name: '', kind: 'SOFT', salience: 40, enabled: true, missingFacts: [], conditions: { all: [{ fact: 'purpose', op: 'eq', value: 'relax' }] }, actions: [{ type: 'prefer', field: 'amenities', op: 'includes', value: 'garden', weight: 10, because: 'Có sân vườn để thư giãn' }] };

function RuleForm({ rule, done }: { rule: Rule; done: () => void }) {
  const [error, setError] = useState('');
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    let conditions, actions;
    try { conditions = JSON.parse(String(f.get('conditions'))); actions = JSON.parse(String(f.get('actions'))); } catch { return setError('Vế IF hoặc THEN không phải JSON hợp lệ. Kiểm tra dấu phẩy và ngoặc.'); }
    const body = { code: f.get('code'), name: f.get('name'), kind: f.get('kind'), salience: Number(f.get('salience')), enabled: f.get('enabled') === 'on', conditions, actions };
    try { await api(rule.id ? `/admin/rules/${rule.id}` : '/admin/rules', { method: rule.id ? 'PUT' : 'POST', body }); done(); } catch (err) { setError(errorText(err)); }
  }
  async function remove() {
    if (!(await ask(`Xóa luật ${rule.code}? Nếu chỉ muốn tạm ngừng, hãy bỏ chọn "Đang bật".`, 'Xóa luật'))) return;
    try { await api(`/admin/rules/${rule.id}`, { method: 'DELETE' }); done(); } catch (err) { setError(errorText(err)); }
  }
  return (
    <form onSubmit={save} className="mt-3 grid gap-3">
      <div className="grid gap-3 sm:grid-cols-4">
        <label><span className="label">Mã</span><input className="field" name="code" required defaultValue={rule.code} /></label>
        <label className="sm:col-span-3"><span className="label">Tên luật</span><input className="field" name="name" required defaultValue={rule.name} /></label>
        <Select className="sm:col-span-2" label="Loại" name="kind" defaultValue={rule.kind} options={Object.entries(KIND).map(([value, label]) => ({ value, label }))} />
        <label><span className="label">Độ ưu tiên</span><input className="field" type="number" name="salience" min={0} max={1000} required defaultValue={rule.salience} /></label>
        <label className="flex items-center gap-2 text-sm sm:pt-6"><input type="checkbox" name="enabled" defaultChecked={rule.enabled} />Đang bật</label>
      </div>
      <label><span className="label">IF (điều kiện)</span><textarea className="field font-mono" name="conditions" rows={6} spellCheck={false} defaultValue={JSON.stringify(rule.conditions, null, 2)} /></label>
      <label><span className="label">THEN (hành động)</span><textarea className="field font-mono" name="actions" rows={8} spellCheck={false} defaultValue={JSON.stringify(rule.actions, null, 2)} /></label>
      <ErrorNote text={error} />
      <div className="flex gap-2"><button className="btn">Lưu luật</button><button type="button" className="btn-quiet" onClick={done}>Đóng</button>{rule.id && <button type="button" className="btn-quiet ml-auto text-coral-ink" onClick={remove}>Xóa</button>}</div>
    </form>
  );
}
function Rules() {
  const { data, error, reload } = useLoad<RuleData>('/admin/rules');
  const [open, setOpen] = useState('');
  const done = () => { setOpen(''); reload(); };
  if (!data) return error ? <ErrorNote text={error} /> : <p className="text-mute">Đang tải…</p>;
  return (
    <div className="grid gap-2">
      <details className="panel text-sm"><summary className="font-medium">Từ vựng dùng trong luật</summary><p className="mt-2"><b>Sự kiện đầu vào:</b> {data.vocabulary.inputFacts.join(', ')}</p><p><b>Thuộc tính căn:</b> {Object.keys(data.vocabulary.fields).join(', ')}</p><p><b>Phép so sánh:</b> {data.vocabulary.operators.join(', ')}</p></details>
      {open === 'new' ? <div className="panel"><RuleForm rule={BLANK} done={done} /></div> : <button className="btn w-fit" onClick={() => setOpen('new')}>Thêm luật</button>}
      {data.rules.map((r) => <article key={r.id} className={`panel rise py-3! ${r.enabled ? '' : 'opacity-60'}`}>
        <div className="flex items-center justify-between gap-2"><p className="min-w-0"><b>{r.code}</b> {r.name}<span className="block text-sm text-mute">{KIND[r.kind]}, ưu tiên {r.salience}{!r.enabled && ', đang tắt'}</span>{r.missingFacts.length > 0 && <span className="block text-sm text-coral-ink">Không có tiêu chí hay luật nào cung cấp: {r.missingFacts.join(', ')}</span>}</p><button className="btn-quiet" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? '' : r.id)}>Sửa</button></div>
        {open === r.id && <RuleForm rule={r} done={done} />}</article>)}
    </div>
  );
}
function Properties() {
  const { data: list, error: loadError, reload } = useLoad<{ items: (Property & { hostName: string })[] }>('/admin/properties');
  const data = list?.items;
  const [error, setError] = useState('');
  async function set(id: string, status: string) { try { await api(`/admin/properties/${id}/status`, { method: 'PATCH', body: { status } }); setError(''); reload(); } catch (e) { setError(errorText(e)); } }
  return (
    <div className="grid gap-2"><ErrorNote text={error || loadError} />{data?.map((p) => <article key={p.id} className="panel rise flex flex-wrap items-center justify-between gap-2 py-3!">
      <p><Link className="font-semibold underline decoration-cadet underline-offset-4 transition-colors hover:text-sea" href={`/properties/${p.id}`}>{p.title}</Link><span className="block text-sm text-mute">{PROPERTY_STATUS[p.status]}, {p.city}, {p.hostName}</span></p>
      <div className="flex gap-2">{p.status !== 'APPROVED' && <button className="btn" onClick={() => set(p.id, 'APPROVED')}>Duyệt</button>}{p.status === 'PENDING' && <button className="btn-quiet" onClick={() => set(p.id, 'REJECTED')}>Từ chối</button>}{p.status === 'APPROVED' && <button className="btn-quiet" onClick={() => set(p.id, 'HIDDEN')}>Ẩn</button>}</div></article>)}</div>
  );
}
const TABS = { rules: 'Bộ luật', properties: 'Duyệt căn', bookings: 'Đơn đặt phòng', commission: 'Hoa hồng', ads: 'Quảng cáo', ledger: 'Dòng tiền', logs: 'Nhật ký' };
function Admin() {
  const [tab, setTab] = useState<keyof typeof TABS>('rules');
  return (
    <div className="grid gap-4 pt-8"><h1>Quản trị</h1>
      <div className="flex flex-wrap gap-2">{Object.entries(TABS).map(([k, v]) => <button key={k} className="btn-quiet" aria-pressed={tab === k} onClick={() => setTab(k as keyof typeof TABS)}>{v}</button>)}</div>
      {tab === 'rules' ? <Rules /> : tab === 'properties' ? <Properties /> : tab === 'bookings' ? <BookingList path="/admin/bookings" showGuest empty="Chưa có đơn nào." /> : tab === 'commission' ? <Commission /> : tab === 'ads' ? <AdminAds /> : tab === 'ledger' ? <LedgerView /> : <Logs />}
    </div>
  );
}
export default function Page() { return <Require role="ADMIN"><Admin /></Require>; }
