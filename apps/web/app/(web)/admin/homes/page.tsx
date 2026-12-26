'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { AdminHead } from '@/components/admin-shell';
import { Photo } from '@/components/photo';
import { PriceEdit } from '@/components/price-edit';
import { Select } from '@/components/select';
import { Empty, ErrorNote, HomeTag, Loading, Pages } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { ask } from '@/lib/ask';
import { PROPERTY_STATUS, TYPE } from '@/lib/format';
import { type HomeAction, removeHomes, setStatus } from '@/lib/homes';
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
  const [note, setNote] = useState('');
  /** Căn đang chọn, giữ nguyên khi sang trang khác */
  const [picked, setPicked] = useState<Map<string, AdminHome>>(() => new Map());
  const [text, setText] = useState(params.get('q') ?? '');
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const get = (k: string) => params.get(k) ?? '';
  function set(patch: Record<string, string>) {
    const p = new URLSearchParams(location.search);
    p.delete('page');
    // Đổi bộ lọc thì bỏ chọn, để không xóa nhầm căn không còn thấy trên màn hình
    if (!('page' in patch)) setPicked(new Map());
    for (const [k, v] of Object.entries(patch)) if (v) p.set(k, v); else p.delete(k);
    router.replace(`/admin/homes${p.toString() ? `?${p}` : ''}`, { scroll: 'page' in patch });
  }
  async function run(key: string, work: () => Promise<string | null>) {
    setBusy(key);
    setNote('');
    try { const said = await work(); setError(''); if (said !== null) { setNote(said); setPicked(new Map()); } } catch (e) { setError(errorText(e)); }
    setBusy('');
    reload();
  }
  const status = (list: AdminHome[], to: HomeAction) => run(list.length === 1 ? list[0]!.id : 'bulk', () => setStatus(list, to));
  const remove = (list: AdminHome[]) => run(list.length === 1 ? list[0]!.id : 'bulk', async () => (await removeHomes(list))?.note ?? null);
  const pick = (list: AdminHome[], on: boolean) => { setNote(''); setPicked((old) => { const next = new Map(old); for (const h of list) if (on) next.set(h.id, h); else next.delete(h.id); return next; }); };
  const chosen = [...picked.values()];
  const all = !!data?.items.length && data.items.every((h) => picked.has(h.id));
  // Xóa hết căn ở trang cuối thì lùi về trang còn căn
  const last = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;
  useEffect(() => { if (data && data.page > last) set({ page: String(last) }); }, [data, last]); // eslint-disable-line react-hooks/exhaustive-deps
  async function sample(visible: boolean) {
    if (visible || (await ask(`Ẩn cả ${data!.sample.visible} căn mẫu? Khách chỉ còn thấy căn thật. Không có gì bị xóa, bạn hiện lại được bất cứ lúc nào.`, 'Ẩn căn mẫu'))) await run('sample', async () => { await api('/admin/sample', { body: { visible } }); return visible ? 'Đã hiện lại căn mẫu' : 'Đã ẩn căn mẫu'; });
  }
  const filtered = [...params.keys()].some((k) => !['page', 'sort'].includes(k));
  return (
    <>
      <AdminHead title="Căn nhà" text="Ẩn thì khách không thấy và hiện lại được. Xóa hẳn chỉ dùng cho căn nhập sai, chưa có đơn nào."><Link className="btn-quiet" href="/admin/import">Nhập từ Excel</Link><Link className="btn" href="/admin/homes/new">Thêm căn</Link></AdminHead>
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
      {note && <p role="status" className="mb-4 rounded-2xl bg-pale px-4 py-3 font-medium">{note}</p>}
      {!data ? !loadError && <Loading /> : !data.items.length ? <Empty text={filtered ? 'Không có căn nào khớp với các lựa chọn này.' : 'Chưa có căn nào. Thêm từng căn, hoặc nhập cả danh sách từ Excel.'}>{filtered ? <button type="button" className="btn-quiet" onClick={() => { setText(''); router.replace('/admin/homes', { scroll: false }); }}>Bỏ hết lựa chọn</button> : <Link className="btn" href="/admin/homes/new">Thêm căn đầu tiên</Link>}</Empty>
        : <><label className="mb-2 inline-flex min-h-11 cursor-pointer items-center gap-2.5 pl-4"><input type="checkbox" checked={all} onChange={(e) => pick(data.items, e.target.checked)} />Chọn {data.items.length} căn ở trang này</label>
        <table className="data"><thead><tr><th>Căn nhà</th><th className="num">Giá một đêm</th><th>Trạng thái</th><th><span className="sr-only">Thao tác</span></th></tr></thead>
          <tbody>{data.items.map((h) => (
            <tr key={h.id} aria-busy={busy === h.id} data-picked={picked.has(h.id) ? '' : undefined}>
              <td><span className="flex min-w-0 items-center gap-3"><label className="-m-2 grid size-11 shrink-0 cursor-pointer place-items-center"><input type="checkbox" aria-label={`Chọn ${h.title}`} checked={picked.has(h.id)} onChange={(e) => pick([h], e.target.checked)} /></label><span className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-foam">{h.cover && <Photo src={h.cover} sizes="56px" />}</span>
                <span className="min-w-0"><Link href={`/admin/homes/${h.id}`} className="font-semibold underline decoration-cadet underline-offset-4 hover:text-sea">{h.title}</Link>{h.isSample && <span className="ml-2 rounded-full bg-foam px-2 py-0.5 text-xs whitespace-nowrap text-mute">Mẫu</span>}
                  <span className="block text-sm text-mute">{TYPE[h.type]} tại {h.city}, {h.bedrooms} phòng ngủ, {h.maxGuests}&nbsp;khách</span><span className="block text-sm text-mute">Chủ nhà: {h.hostName}</span>{h.issues.length > 0 && <span className="block text-sm text-coral-ink">{h.issues[0]}{h.issues.length > 1 && `, và ${h.issues.length - 1} điểm khác`}</span>}</span></span></td>
              <td data-label="Giá một đêm" className="num"><PriceEdit home={h} saved={(said) => { setNote(said); reload(); }} /></td>
              <td data-label="Trạng thái"><HomeTag status={h.status} /></td>
              <td><span className="flex flex-wrap justify-end gap-1.5 max-md:pt-1 xl:flex-nowrap">
                {h.status === 'PENDING' && <><button type="button" className="btn min-h-10! px-4!" disabled={!!busy} onClick={() => status([h], 'APPROVED')}>Duyệt</button><button type="button" className="btn-quiet min-h-10!" disabled={!!busy} onClick={() => status([h], 'REJECTED')}>Từ chối</button></>}
                {h.status === 'APPROVED' && <button type="button" className="btn-quiet min-h-10!" disabled={!!busy} onClick={() => status([h], 'HIDDEN')}>Ẩn</button>}
                {(h.status === 'HIDDEN' || h.status === 'REJECTED') && <button type="button" className="btn-quiet min-h-10!" disabled={!!busy} onClick={() => status([h], 'APPROVED')}>Hiện lại</button>}
                <Link className="btn-quiet min-h-10! whitespace-nowrap" aria-label={`Nhân bản ${h.title}`} href={`/admin/homes/new?from=${h.id}`}>Nhân bản</Link>
                <button type="button" className="btn-quiet min-h-10! text-coral-ink" disabled={!!busy} aria-label={`Xóa ${h.title}`} onClick={() => remove([h])}>Xóa</button>
              </span></td>
            </tr>))}</tbody></table></>}
      {data && <Pages page={data.page} total={data.total} size={data.pageSize} go={(p) => set({ page: String(p) })} />}
      {chosen.length > 0 && <div role="region" aria-label="Căn đang chọn" className="form-bar sticky bottom-3 z-10 mt-4 flex flex-wrap items-center gap-2 rounded-3xl bg-card p-3 pl-5 shadow-high">
        <span className="flex items-center gap-3 max-sm:w-full max-sm:justify-between sm:mr-auto"><b aria-live="polite">Đã chọn {chosen.length} căn</b><button type="button" className="min-h-11 px-1 font-semibold text-sea underline underline-offset-4" onClick={() => setPicked(new Map())}>Bỏ chọn</button></span>
        <button type="button" className="btn-quiet max-sm:flex-1" disabled={!!busy} onClick={() => status(chosen, 'APPROVED')}>Hiện</button>
        <button type="button" className="btn-quiet max-sm:flex-1" disabled={!!busy} onClick={() => status(chosen, 'HIDDEN')}>Ẩn</button>
        <button type="button" className="btn-danger max-sm:flex-1" disabled={!!busy} onClick={() => remove(chosen)}>Xóa hẳn</button>
      </div>}
    </>
  );
}
export default function Page() { return <Suspense><Homes /></Suspense>; }
