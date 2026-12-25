'use client';
import Link from 'next/link';
import { type FormEvent, useRef, useState } from 'react';
import { api, errorText } from '@/lib/api';
import { ask } from '@/lib/ask';
import { explain } from '@/lib/rule-text';
import type { Rule, RuleHealth, RuleVocabulary, SearchResult } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { AdminHead } from './admin-shell';
import { Select } from './select';
import { Empty, ErrorNote, Loading } from './ui';

const KIND = { INFER: 'Suy diễn', HARD: 'Bắt buộc', SOFT: 'Cộng điểm' };
const KIND_HELP = { INFER: 'Rút ra điều mới từ thông tin khách nhập', HARD: 'Loại căn không đạt', SOFT: 'Đẩy căn hợp hơn lên trước' };
const BLANK: Rule = { id: '', code: '', name: '', kind: 'SOFT', salience: 40, enabled: true, missingFacts: [], conditions: { all: [{ fact: 'purpose', op: 'eq', value: 'relax' }] }, actions: [{ type: 'prefer', field: 'amenities', op: 'includes', value: 'garden', weight: 10, because: 'Có sân vườn để thư giãn' }] };

function RuleForm({ rule, words, done, close }: { rule: Rule; words: RuleVocabulary; done: () => void; close: () => void }) {
  const [error, setError] = useState('');
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    let conditions, actions;
    try { conditions = JSON.parse(String(f.get('conditions'))); actions = JSON.parse(String(f.get('actions'))); } catch { return setError('Phần Nếu hoặc Thì viết chưa đúng dạng. Kiểm tra dấu phẩy, dấu nháy và ngoặc.'); }
    const body = { code: f.get('code'), name: f.get('name'), kind: f.get('kind'), salience: Number(f.get('salience')), enabled: f.get('enabled') === 'on', conditions, actions };
    try { await api(rule.id ? `/admin/rules/${rule.id}` : '/admin/rules', { method: rule.id ? 'PUT' : 'POST', body }); done(); } catch (err) { setError(errorText(err)); }
  }
  async function remove() {
    if (!(await ask(`Xóa luật ${rule.code}? Nếu chỉ muốn tạm ngừng, hãy bỏ chọn "Đang bật" rồi lưu.`, 'Xóa luật'))) return;
    try { await api(`/admin/rules/${rule.id}`, { method: 'DELETE' }); done(); } catch (err) { setError(errorText(err)); }
  }
  return (
    <form onSubmit={save} className="grid gap-4">
      <div className="grid gap-3 sm:grid-cols-4">
        <label><span className="label">Mã</span><input className="field" name="code" required defaultValue={rule.code} placeholder="R50" /></label>
        <label className="sm:col-span-3"><span className="label">Tên luật</span><input className="field" name="name" required defaultValue={rule.name} /></label>
        <Select className="sm:col-span-2" label="Loại" name="kind" defaultValue={rule.kind} options={(Object.keys(KIND) as Rule['kind'][]).map((value) => ({ value, label: `${KIND[value]}: ${KIND_HELP[value].toLowerCase()}` }))} />
        <label><span className="label">Độ ưu tiên</span><input className="field" type="number" name="salience" min={0} max={1000} required defaultValue={rule.salience} /></label>
        <label className="flex min-h-11 cursor-pointer items-center gap-2.5 self-end"><input type="checkbox" name="enabled" defaultChecked={rule.enabled} />Đang bật</label>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <label><span className="label">Nếu (điều kiện)</span><textarea className="field font-mono text-sm" name="conditions" rows={9} spellCheck={false} defaultValue={JSON.stringify(rule.conditions, null, 2)} /></label>
        <label><span className="label">Thì (kết luận)</span><textarea className="field font-mono text-sm" name="actions" rows={9} spellCheck={false} defaultValue={JSON.stringify(rule.actions, null, 2)} /></label>
      </div>
      <details className="text-sm"><summary className="py-1 font-medium text-sea">Các từ dùng được trong luật</summary><div className="mt-2 grid gap-2 rounded-2xl bg-foam p-4"><p><b>Thông tin khách:</b> {Object.entries(words.labels).map(([k, v]) => `${k} (${v.toLowerCase()})`).join(', ')}</p><p><b>Thuộc tính căn:</b> {Object.keys(words.fields).join(', ')}</p><p><b>Phép so sánh:</b> {words.operators.join(', ')}</p></div></details>
      <ErrorNote text={error} />
      <div className="flex flex-wrap gap-2"><button className="btn">Lưu luật</button><button type="button" className="btn-quiet" onClick={close}>Đóng</button>{rule.id && <button type="button" className="btn-quiet ml-auto text-coral-ink" onClick={remove}>Xóa</button>}</div>
    </form>
  );
}

const first = (s: string) => s[0]!.toUpperCase() + s.slice(1);
/** Thử một nhu cầu ngay tại chỗ: luật nào được dùng, căn nào đứng đầu và vì sao. */
function Try({ rules, words }: { rules: Rule[]; words: RuleVocabulary }) {
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function run(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const criteria = Object.fromEntries([...new FormData(e.currentTarget)].filter(([, v]) => v !== '' && v !== '0').map(([k, v]) => [k, /^\d+$/.test(String(v)) ? Number(v) : v]));
    setBusy(true);
    try { setResult(await api<SearchResult>('/search', { body: { criteria } })); setError(''); } catch (err) { setError(errorText(err)); }
    setBusy(false);
  }
  const number = (name: string, label: string, value: string, min: number) => <label><span className="label">{label}</span><input className="field" type="number" name={name} min={min} max={60} defaultValue={value} /></label>;
  return (
    <section className="panel grid gap-4"><div><h2 className="text-xl!">Thử một nhu cầu</h2><p className="text-mute">Nhập như khách, xem luật nào được dùng và căn nào đứng đầu.</p></div>
      <form onSubmit={run} className="grid items-end gap-3 sm:grid-cols-3 xl:grid-cols-[1.2fr_1.2fr_1fr_1fr_1fr_auto]">
        <Select label="Đi cùng" name="groupType" defaultValue="family" options={[['', 'Chưa chọn'], ['family', 'Gia đình'], ['friends', 'Bạn bè'], ['couple', 'Cặp đôi'], ['company', 'Công ty']].map(([value, label]) => ({ value: value!, label: label! }))} />
        <Select label="Mục đích" name="purpose" options={[['', 'Chưa chọn'], ['relax', 'Nghỉ dưỡng'], ['party', 'Tiệc tùng'], ['work', 'Làm việc'], ['explore', 'Khám phá']].map(([value, label]) => ({ value: value!, label: label! }))} />
        {number('guests', 'Số khách', '6', 1)}{number('children', 'Trẻ em', '2', 0)}{number('elderly', 'Người lớn tuổi', '0', 0)}
        <button className="btn" disabled={busy}>Chạy thử</button>
      </form>
      <ErrorNote text={error} />
      {result && <div className="grid gap-6 border-t border-line pt-4 lg:grid-cols-2">
        <div><h3 className="font-semibold">{result.inference?.trace.length ?? 0} luật được dùng</h3><ol className="mt-2 grid gap-2.5 text-sm">{result.inference?.trace.map((s) => { const r = rules.find((x) => x.code === s.rule); return <li key={s.step}><b>{s.rule}</b> {s.name}{r && <span className="block text-mute">{first(explain(r, words).then.join('; '))}</span>}</li>; })}</ol></div>
        <div><h3 className="font-semibold">{result.total} căn phù hợp{result.relaxed && ', đã nới bớt luật bắt buộc'}</h3><ol className="mt-2 grid gap-2.5 text-sm">{result.items.filter((i) => !i.sponsored).slice(0, 5).map((i) => <li key={i.id}><Link className="font-semibold underline decoration-cadet underline-offset-4 hover:text-sea" href={`/properties/${i.id}`}>{i.title}</Link> {i.score !== null && `${Math.round(i.score)}%`}<span className="block text-mute">{i.reasons.slice(0, 4).map((r) => `${r.text}${r.points ? ` (${Math.round(r.points)} điểm)` : ''}`).join(', ')}</span></li>)}</ol></div>
      </div>}
    </section>
  );
}

function Health({ data, show }: { data: RuleHealth; show: (code: string) => void }) {
  const failed = data.scenarios.filter((s) => !s.ok).length;
  const good = !failed && !data.warnings.length;
  return (
    <section className="grid gap-5">
      <div className={`flex items-start gap-4 rounded-3xl p-5 ${good ? 'bg-pale' : 'bg-coral-soft text-coral-ink'}`}>
        <svg viewBox="0 0 24 24" aria-hidden="true" className="mt-0.5 size-7 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="9.5" /><path d={good ? 'm7.5 12.5 3 3 6-6.5' : 'M12 7v6M12 16.5v.1'} /></svg>
        <div><h2 className="text-xl!">{good ? 'Hệ chuyên gia đang chạy ổn' : `Có ${data.warnings.length + failed} điểm cần xem lại`}</h2><p>{data.rules.on} luật đang bật{data.rules.off > 0 && `, ${data.rules.off} luật tắt`}. Đạt {data.scenarios.length - failed} trên {data.scenarios.length} tình huống chuẩn. Đã chạy thử trên {data.homes} căn đang hiển thị.</p></div>
      </div>
      {data.warnings.length > 0 && <ul className="panel grid gap-3">{data.warnings.map((w) => <li key={w.rule + w.text} className="flex flex-wrap items-baseline justify-between gap-2"><span className="min-w-0"><b>{w.rule}</b> {w.text}<span className="block text-sm text-mute">{w.level === 'error' ? 'Luật không chạy được cho tới khi sửa' : 'Luật vẫn chạy, nhưng nên xem lại'}</span></span><button type="button" className="btn-quiet min-h-10!" onClick={() => show(w.rule)}>Sửa luật</button></li>)}</ul>}
      {data.unowned.length > 0 && <p className="rounded-2xl bg-card px-4 py-3 shadow-low">Luật có tìm tới nhưng chưa căn nào khai: {data.unowned.map((a) => `${a.name} (${a.rules.join(', ')})`).join('; ')}. Nếu căn của bạn có, hãy bổ sung ở phần tiện ích.</p>}
      <div><h2 className="text-xl!">Tình huống chuẩn</h2><p className="mb-3 text-mute">Mỗi tình huống có đáp án biết trước. Cột cuối là kết quả trên các căn đang có.</p>
        <table className="data"><thead><tr><th>Tình huống</th><th>Kết quả</th><th>Căn đứng đầu trên dữ liệu của bạn</th></tr></thead><tbody>{data.scenarios.map((s) => (
          <tr key={s.code}><td><span><b>{s.name}</b><span className="block text-sm text-mute">{s.fired.length ? `Dùng luật ${s.fired.join(', ')}` : 'Không luật nào được dùng'}</span>{s.problems.map((p) => <span key={p} className="block text-sm text-coral-ink">{p}</span>)}</span></td>
            <td data-label="Kết quả"><span className={`rounded-full px-3 py-1 text-xs font-medium whitespace-nowrap ${s.ok ? 'bg-pale text-ink' : 'bg-coral-soft text-coral-ink'}`}>{s.ok ? 'Đạt' : 'Chưa đạt'}</span></td>
            <td><span className="text-sm">{s.real.top.length ? s.real.top.map((h, i) => <span key={h.id}>{i > 0 && ', '}<Link className="underline decoration-cadet underline-offset-4 hover:text-sea" href={`/properties/${h.id}`}>{h.title}</Link></span>) : 'Chưa có căn nào đáp ứng'}{s.real.relaxed && s.real.top.length > 0 && <span className="block text-mute">Đã nới bớt luật bắt buộc vì không căn nào đạt hết</span>}</span></td></tr>))}</tbody></table></div>
    </section>
  );
}

export function RulesAdmin() {
  const { data, error, reload } = useLoad<{ rules: Rule[]; vocabulary: RuleVocabulary }>('/admin/rules', true);
  const health = useLoad<RuleHealth>('/admin/rules/health', true);
  const [open, setOpen] = useState('');
  const [kind, setKind] = useState<Rule['kind'] | ''>('');
  const list = useRef<HTMLDivElement>(null);
  const done = () => { setOpen(''); reload(); health.reload(); };
  function show(code: string) { const r = data?.rules.find((x) => x.code === code); if (!r) return; setKind(''); setOpen(r.id); requestAnimationFrame(() => document.getElementById(`luat-${code}`)?.scrollIntoView({ block: 'center' })); }
  const rules = data?.rules.filter((r) => !kind || r.kind === kind);
  return (
    <>
      <AdminHead title="Hệ chuyên gia" text="Các luật quyết định căn nào được gợi ý cho khách. Trang này tự kiểm tra lại mỗi khi bạn mở, nên hãy ghé qua sau khi thêm dữ liệu."><button type="button" className="btn-quiet" onClick={health.reload}>Kiểm tra lại</button></AdminHead>
      <div className="grid gap-8">
        <ErrorNote text={health.error || error} />
        {health.data ? <Health data={health.data} show={show} /> : !health.error && <Loading rows={3} />}
        {data && <Try rules={data.rules} words={data.vocabulary} />}
        <section ref={list}><div className="mb-3 flex flex-wrap items-end justify-between gap-3"><div><h2 className="text-xl!">Bộ luật</h2><p className="text-mute">Thay đổi có hiệu lực ngay cho lần tìm tiếp theo.</p></div>{open !== 'new' && <button type="button" className="btn" onClick={() => setOpen('new')}>Thêm luật</button>}</div>
          {open === 'new' && data && <div className="panel mb-4"><RuleForm rule={BLANK} words={data.vocabulary} done={done} close={() => setOpen('')} /></div>}
          <div role="group" aria-label="Loại luật" className="mb-3 flex flex-wrap gap-2">{([['', 'Tất cả'], ...Object.entries(KIND)] as [Rule['kind'] | '', string][]).map(([k, label]) => <button key={label} type="button" className="chip" aria-pressed={kind === k} onClick={() => setKind(k)}>{label}{data && <span className="ml-2 text-sm opacity-80">{k ? data.rules.filter((r) => r.kind === k).length : data.rules.length}</span>}</button>)}</div>
          {!data ? !error && <Loading /> : !rules?.length ? <Empty text="Chưa có luật nào thuộc loại này." /> : <ul className="rounded-[20px] bg-card shadow-low">{rules.map((r) => { const { when, then } = explain(r, data.vocabulary); return (
            <li key={r.id} id={`luat-${r.code}`} className="border-line px-4 py-4 not-first:border-t sm:px-5">
              <div className={`flex items-start justify-between gap-4 ${r.enabled ? '' : 'opacity-65'}`}><div className="min-w-0"><p><b>{r.code}</b> <b>{r.name}</b> <span className="ml-1 rounded-full bg-foam px-2.5 py-0.5 text-xs whitespace-nowrap text-mute">{KIND[r.kind]}{!r.enabled && ', đang tắt'}</span></p>
                <p className="mt-1 max-w-[75ch]"><span className="text-mute">Nếu</span> {when} <span className="text-mute">thì</span> {then.join('; ')}.</p>
                {r.missingFacts.length > 0 && <p className="mt-1 text-sm text-coral-ink">Không có tiêu chí hay luật nào cung cấp: {r.missingFacts.join(', ')}</p>}</div>
                <button type="button" className="btn-quiet min-h-10! shrink-0" aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? '' : r.id)}>{open === r.id ? 'Đóng' : 'Sửa'}</button></div>
              {open === r.id && <div className="mt-4 border-t border-line pt-4"><RuleForm rule={r} words={data.vocabulary} done={done} close={() => setOpen('')} /></div>}
            </li>); })}</ul>}
        </section>
      </div>
    </>
  );
}
