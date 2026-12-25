'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { AdminHead } from '@/components/admin-shell';
import { Photo } from '@/components/photo';
import { Select } from '@/components/select';
import { Empty, ErrorNote, HomeTag, Loading, Pages } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { ask } from '@/lib/ask';
import { money, PROPERTY_STATUS, TYPE } from '@/lib/format';
import type { AdminHome, HomeList } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const SORTS = [['new', 'Mới thêm trước'], ['edited', 'Mới sửa trước'], ['title', 'Tên A đến Z'], ['cheap', 'Giá thấp trước'], ['dear', 'Giá cao trước'], ['rating', 'Điểm cao trước']].map(([value, label]) => ({ value: value!, label: label! }));
const TABS: ['' | AdminHome['status'], string][] = [['', 'Tất cả'], ['PENDING', PROPERTY_STATUS.PENDING], ['APPROVED', PROPERTY_STATUS.APPROVED], ['HIDDEN', PROPERTY_STATUS.HIDDEN], ['REJECTED', PROPERTY_STATUS.REJECTED]];

function Homes() {
  const router = useRouter();
  const params = useSearchParams();
  const raw = params.toString();
  const { data, error: loadError, reload } = useLoad<HomeList>(`/admin/properties?${raw}`, true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState('');
  const [text, setText] = useState(params.get('q') ?? '');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const get = (k: string) => params.get(k) ?? '';
  function set(patch: Record<string, string>) {
    const p = new URLSearchParams(location.search);
    p.delete('page');
    for (const [k, v] of Object.entries(patch)) if (v) p.set(k, v); else p.delete(k);
    router.replace(`/admin/homes${p.toString() ? `?${p}` : ''}`, { scroll: 'page' in patch });
  }
  async function run(key: string, work: () => Promise<unknown>) { setBusy(key); try { await work(); setError(''); reload(); } catch (e) { setError(errorText(e)); } setBusy(''); }
  const status = (h: AdminHome, to: string) => run(h.id, () => api(`/admin/properties/${h.id}/status`, { method: 'PATCH', body: { status: to } }));
  async function hide(h: AdminHome) { if (await ask(`Ẩn ${h.title}? Khách sẽ không tìm thấy căn này nữa. Đơn đã đặt vẫn giữ nguyên, và bạn hiện lại được bất cứ lúc nào.`, 'Ẩn căn')) await status(h, 'HIDDEN'); }
  async function sample(visible: boolean) {
    if (visible || (await ask(`Ẩn cả ${data!.sample.visible} căn mẫu? Khách chỉ còn thấy căn thật. Không có gì bị xóa, bạn hiện lại được bất cứ lúc nào.`, 'Ẩn căn mẫu'))) await run('sample', () => api('/admin/sample', { body: { visible } }));
  }
  const filtered = [...params.keys()].some((k) => !['page', 'sort'].includes(k));
  return (
    <>
      <AdminHead title="Căn nhà" text="Thêm, sửa, duyệt và ẩn căn. Ẩn không làm mất dữ liệu."><Link className="btn-quiet" href="/admin/import">Nhập từ Excel</Link><Link className="btn" href="/admin/homes/new">Thêm căn</Link></AdminHead>
      <div role="group" aria-label="Trạng thái" className="mb-4 flex flex-wrap gap-2">{TABS.filter(([value]) => !value || get('status') === value || !data || data.counts[value]).map(([value, label]) => <button key={label} type="button" className="chip gap-2" aria-pressed={get('status') === value} onClick={() => set({ status: value })}>{label}{data && <span className="text-sm opacity-80">{data.counts[value || 'all']}</span>}</button>)}</div>
      <div className="mb-4 grid grid-cols-1 items-end gap-3 min-[380px]:grid-cols-2 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <label className="min-[380px]:max-xl:col-span-2"><span className="label">Tìm căn</span><input type="search" className="field" value={text} placeholder="Tên căn, địa chỉ, chủ nhà" onChange={(e) => { const q = e.target.value; setText(q); clearTimeout(timer.current); timer.current = setTimeout(() => set({ q: q.trim() }), 300); }} /></label>
        <Select label="Nơi đến" value={get('city')} onChange={(v) => set({ city: v })} options={[{ value: '', label: 'Mọi nơi' }, ...(data?.cities ?? []).map((c) => ({ value: c, label: c }))]} />
        <Select label="Nguồn dữ liệu" value={get('sample')} onChange={(v) => set({ sample: v })} options={[{ value: '', label: 'Cả thật và mẫu' }, { value: '0', label: 'Căn thật' }, { value: '1', label: 'Căn mẫu' }]} />
        <Select label="Sắp xếp" value={get('sort') || 'new'} onChange={(v) => set({ sort: v === 'new' ? '' : v })} options={SORTS} />
        <button type="button" className="chip justify-center border border-cadet shadow-none!" aria-pressed={!!get('issue')} onClick={() => set({ issue: get('issue') ? '' : '1' })}>Cần xem lại</button>
      </div>
      {data && data.sample.total > 0 && <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-pale px-4 py-3"><p>{data.sample.visible ? `${data.sample.visible} căn mẫu đang hiển thị cho khách. Khi đã có căn thật, bạn có thể ẩn hết trong một lần bấm.` : `${data.sample.total} căn mẫu đang được ẩn, khách chỉ thấy căn thật.`}</p><button type="button" className="btn-quiet" disabled={busy === 'sample'} onClick={() => sample(!data.sample.visible)}>{data.sample.visible ? 'Ẩn căn mẫu' : 'Hiện lại căn mẫu'}</button></div>}
      <ErrorNote text={error || loadError} />
      {!data ? !loadError && <Loading /> : !data.items.length ? <Empty text={filtered ? 'Không có căn nào khớp với các lựa chọn này.' : 'Chưa có căn nào. Thêm từng căn, hoặc nhập cả danh sách từ Excel.'}>{filtered ? <button type="button" className="btn-quiet" onClick={() => { setText(''); router.replace('/admin/homes', { scroll: false }); }}>Bỏ hết lựa chọn</button> : <Link className="btn" href="/admin/homes/new">Thêm căn đầu tiên</Link>}</Empty>
        : <table className="data"><thead><tr><th>Căn nhà</th><th>Chủ nhà</th><th className="num">Giá một đêm</th><th>Trạng thái</th><th><span className="sr-only">Thao tác</span></th></tr></thead>
          <tbody>{data.items.map((h) => (
            <tr key={h.id} aria-busy={busy === h.id}>
              <td><span className="flex min-w-0 items-center gap-3"><span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-foam">{h.cover && <Photo src={h.cover} sizes="56px" />}</span>
                <span className="min-w-0"><Link href={`/admin/homes/${h.id}`} className="font-semibold underline decoration-cadet underline-offset-4 hover:text-sea">{h.title}</Link>{h.isSample && <span className="ml-2 rounded-full bg-foam px-2 py-0.5 text-xs whitespace-nowrap text-mute">Mẫu</span>}
                  <span className="block text-sm text-mute">{TYPE[h.type]} tại {h.city}, {h.bedrooms} phòng ngủ, {h.maxGuests}&nbsp;khách</span>{h.issues.length > 0 && <span className="block text-sm text-coral-ink">{h.issues[0]}{h.issues.length > 1 && `, và ${h.issues.length - 1} điểm khác`}</span>}</span></span></td>
              <td data-label="Chủ nhà"><span>{h.hostName}</span></td>
              <td data-label="Giá một đêm" className="num">{money(h.basePrice)}</td>
              <td data-label="Trạng thái"><HomeTag status={h.status} /></td>
              <td><span className="flex flex-wrap justify-end gap-1.5 max-md:pt-1">
                {h.status === 'PENDING' && <><button type="button" className="btn min-h-10! px-4!" disabled={!!busy} onClick={() => status(h, 'APPROVED')}>Duyệt</button><button type="button" className="btn-quiet min-h-10!" disabled={!!busy} onClick={() => status(h, 'REJECTED')}>Từ chối</button></>}
                {h.status === 'APPROVED' && <button type="button" className="btn-quiet min-h-10!" disabled={!!busy} onClick={() => hide(h)}>Ẩn</button>}
                {(h.status === 'HIDDEN' || h.status === 'REJECTED') && <button type="button" className="btn-quiet min-h-10!" disabled={!!busy} onClick={() => status(h, 'APPROVED')}>Hiện lại</button>}
              </span></td>
            </tr>))}</tbody></table>}
      {data && <Pages page={data.page} total={data.total} size={data.pageSize} go={(p) => set({ page: String(p) })} />}
    </>
  );
}
export default function Page() { return <Suspense><Homes /></Suspense>; }
