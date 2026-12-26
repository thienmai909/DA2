'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { flushSync } from 'react-dom';
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from 'react';
import { api, ApiError, errorText } from '@/lib/api';
import { digits, group } from '@/lib/text';
import type { HomeForm as Setup, HostRow, Limit, Property } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { PhotoPicker, type Shot, shotOf } from './photo-picker';
import { Select } from './select';
import { Suggest } from './suggest';
import { ErrorNote } from './ui';

const TEXT = ['title', 'description', 'address', 'city'];
const COUNTS = ['bedrooms', 'beds', 'bathrooms', 'maxGuests', 'areaM2'];
const OPTIONAL = ['areaM2', 'weekendPrice'];
const MONEY = ['basePrice', 'weekendPrice', 'cleaningFee'];
const KEYS = ['title', 'city', 'address', 'point', 'mapUrl', ...COUNTS, ...MONEY, 'depositPercent', 'description'];
type Values = Record<string, string>;

function check(key: string, value: string, limit?: Limit): string {
  if (!limit || (OPTIONAL.includes(key) && !value)) return '';
  if (!value.trim()) return 'Chưa nhập';
  if (TEXT.includes(key)) { const n = value.trim().length; return n < limit.min || n > limit.max ? `Cần từ ${limit.min} đến ${group(limit.max)} ký tự, đang có ${n}` : ''; }
  return Number(value) < limit.min || Number(value) > limit.max ? `Cần từ ${group(limit.min)} đến ${group(limit.max)}` : '';
}
const PointMap = dynamic(() => import('./point-map').then((m) => m.PointMap), { ssr: false, loading: () => <div className="wait h-104" /> });

/** Bản nháp của căn đang thêm, để lỡ đóng trang vẫn làm tiếp được. Ảnh đang tải dở không giữ. */
interface Draft { values: Values; has: string[]; shots: Pick<Shot, 'kind' | 'url' | 'caption'>[]; host: string }
function stored<T>(key: string): T | null { try { return JSON.parse(localStorage.getItem(key) ?? 'null') as T | null; } catch { return null; } }
const keep = (key: string, value: string | null) => { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); } catch { /* trình duyệt chặn lưu thì thôi */ } };
const LAST_HOST = 'chu-nha-vua-chon';

const Section = ({ title, text, children }: { title: string; text?: string; children: ReactNode }) => <section className="panel grid gap-4"><div><h2 className="text-xl!">{title}</h2>{text && <p className="text-mute">{text}</p>}</div>{children}</section>;

/** Biểu mẫu căn nhà, dùng chung cho chủ nhà và quản trị viên. hosts chỉ có khi quản trị viên thêm căn hộ chủ nhà. */
export function HomeForm({ initial, from, hosts, saved, back }: { initial?: Property; /** Căn được nhân bản: chép mọi thứ trừ tên và ảnh */ from?: Property; hosts?: HostRow[]; saved?: (p: Property) => void; back: string }) {
  const setup = useLoad<Setup>('/home-form');
  const model = initial ?? from;
  const draftKey = hosts ? 'nhap-can-quan-tri' : 'nhap-can';
  const [draft, setDraft] = useState(() => (model ? null : stored<Draft>(draftKey)));
  const [values, setValues] = useState<Values>(() => draft?.values ?? ({
    type: model?.type ?? 'HOMESTAY', point: model ? `${model.latitude}, ${model.longitude}` : '', cleaningFee: '0', depositPercent: '30', mapUrl: initial?.mapUrl ?? '',
    ...Object.fromEntries([...TEXT, ...COUNTS, ...MONEY, 'depositPercent'].flatMap((k) => { const v = from && k === 'title' ? null : model?.[k as keyof Property]; return v === undefined || v === null ? [] : [[k, String(v)]]; })),
  }));
  const [has, setHas] = useState(() => new Set(draft?.has ?? model?.amenities.map((a) => a.code)));
  const [shots, setShots] = useState<Shot[]>(() => (draft?.shots ?? initial?.media)?.map(shotOf) ?? []);
  // Chủ nhà: của căn được nhân bản, rồi tới người vừa chọn lần trước, hoặc người duy nhất
  const [host, setHost] = useState(() => {
    const active = hosts?.filter((h) => h.active).map((h) => h.id) ?? [];
    return [draft?.host, from?.host.id, stored<string>(LAST_HOST)].find((id) => id && active.includes(id)) ?? (active.length === 1 ? active[0]! : '');
  });
  const [publish, setPublish] = useState(true);
  const [errors, setErrors] = useState<Values>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Property | null>(null);
  const [place, setPlace] = useState(model ? { latitude: model.latitude, longitude: model.longitude, text: `${model.latitude}, ${model.longitude}` } : null);
  const dirty = useRef(false);
  const form = useRef<HTMLFormElement>(null);
  const limits = setup.data?.limits ?? {};
  useEffect(() => {
    const stay = (e: BeforeUnloadEvent) => { if (dirty.current && model) e.preventDefault(); };
    addEventListener('beforeunload', stay);
    return () => removeEventListener('beforeunload', stay);
  }, [model]);
  useEffect(() => {
    if (model || !dirty.current) return;
    const t = setTimeout(() => keep(draftKey, JSON.stringify({ values, has: [...has], shots: shots.filter((s) => s.url).map(({ kind, url, caption }) => ({ kind, url, caption })), host } satisfies Draft)), 400);
    return () => clearTimeout(t);
  }, [model, draftKey, values, has, shots, host]);
  /** Câu mô tả ghép từ những gì đã điền, để có sẵn khung rồi viết thêm */
  function describe() {
    const names = setup.data!.amenities.filter((a) => has.has(a.code)).map((a) => a.name.toLowerCase());
    const room = [['bedrooms', 'phòng ngủ'], ['beds', 'giường'], ['bathrooms', 'phòng tắm']].filter(([k]) => values[k!]).map(([k, t]) => `${values[k!]} ${t}`).join(', ');
    const lines = [`${values.title?.trim() || (values.type === 'VILLA' ? 'Villa' : 'Homestay')} cho thuê nguyên căn${values.city ? ` tại ${values.city}` : ''}${room ? `, gồm ${room}` : ''}${values.maxGuests ? `, đón tối đa ${values.maxGuests} khách` : ''}.`];
    if (names.length) lines.push(`Căn nhà có ${names.join(', ')}.`);
    set('description', lines.join(' '));
  }

  const touch = () => { dirty.current = true; setDone(null); };
  function set(key: string, value: string) { touch(); setValues((v) => ({ ...v, [key]: value })); if (errors[key]) setErrors((e) => ({ ...e, [key]: '' })); }
  const leave = (key: string) => { if (values[key]) setErrors((e) => ({ ...e, [key]: check(key, values[key] ?? '', limits[key]) })); };
  /** Đọc ô tọa độ. Trả về null khi chưa đúng. */
  async function locate() {
    const text = (values.point ?? '').trim();
    if (place?.text === text) return place;
    if (!text) { setErrors((e) => ({ ...e, point: 'Chưa nhập' })); return null; }
    try { const p = { ...(await api<{ latitude: number; longitude: number }>('/home-form/point', { body: { text } })), text }; setPlace(p); setErrors((e) => ({ ...e, point: '' })); return p; }
    catch (e) { setPlace(null); setErrors((o) => ({ ...o, point: errorText(e).replace(/^Tọa độ: /, '') })); return null; }
  }
  /** Liên kết đầy đủ có sẵn tọa độ, nên ô tọa độ còn trống thì điền luôn. Liên kết rút gọn thì không có, bỏ qua. */
  async function fromLink() {
    const link = (values.mapUrl ?? '').trim();
    if (!link || (values.point ?? '').trim()) return;
    try { const p = await api<{ latitude: number; longitude: number }>('/home-form/point', { body: { text: link } }); const text = `${p.latitude}, ${p.longitude}`; set('point', text); setPlace({ ...p, text }); } catch { /* liên kết không kèm tọa độ */ }
  }
  /** Vẽ xong mọi dòng lỗi rồi mới tìm ô sai đầu tiên, nếu không trang có thể dừng ở một ô phía dưới */
  function fail(list: (old: Values) => Values, text: string) {
    flushSync(() => { setErrors(list); setError(text); });
    const first = form.current?.querySelector<HTMLElement>('[aria-invalid="true"]');
    first?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: 'center' });
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const wrong: Values = Object.fromEntries([...TEXT, ...COUNTS, ...MONEY, 'depositPercent'].map((k) => [k, check(k, values[k] ?? '', limits[k])] as [string, string]).filter(([, v]) => v));
    if (hosts && !host) wrong.hostId = 'Chưa chọn chủ nhà';
    const point = await locate();
    if (Object.keys(wrong).length || !point) return fail((o) => ({ point: o.point ?? '', ...wrong }), 'Còn ô chưa đúng, xem các dòng chữ đỏ.');
    setErrors({});
    const body = {
      ...Object.fromEntries(TEXT.map((k) => [k, values[k]!.trim()])), type: values.type, latitude: point.latitude, longitude: point.longitude, mapUrl: (values.mapUrl ?? '').trim() || null,
      ...Object.fromEntries([...COUNTS, ...MONEY, 'depositPercent'].map((k) => [k, values[k] ? Number(values[k]) : null])),
      amenities: [...has], media: shots.filter((s) => s.url).map(({ kind, url, caption }) => ({ kind, url, caption })), ...(hosts && { hostId: host, publish }),
    };
    setBusy(true);
    setError('');
    try {
      const p = await api<Property>(initial ? `/properties/${initial.id}` : hosts ? '/admin/properties' : '/properties', { method: initial ? 'PATCH' : 'POST', body });
      dirty.current = false;
      if (!model) keep(draftKey, null);
      if (hosts) keep(LAST_HOST, JSON.stringify(host));
      setDone(p);
      setShots((now) => now.filter((s) => s.url));
      saved?.(p);
    } catch (err) {
      // Lỗi của ô nào đặt cạnh ô đó, phần còn lại đặt ở cuối biểu mẫu
      const list = err instanceof ApiError ? err.list : [errorText(err)];
      const at: Values = {}, rest: string[] = [];
      for (const m of list) { const key = KEYS.find((k) => limits[k] && m.startsWith(`${limits[k].label}: `)); if (key) at[key] = m.slice(limits[key]!.label.length + 2); else rest.push(m); }
      fail(() => at, rest.join('. ') || 'Còn ô chưa đúng, xem các dòng chữ đỏ.');
    }
    setBusy(false);
  }
  const note = (key: string, hint?: ReactNode) => (errors[key] ? <span id={`${key}-ghi`} role="alert" className="mt-1 block text-sm text-coral-ink">{errors[key]}</span> : hint ? <span id={`${key}-ghi`} className="mt-1 block text-sm text-mute">{hint}</span> : null);
  const aria = (key: string, hint?: unknown) => ({ id: key, 'aria-invalid': !!errors[key], 'aria-describedby': errors[key] || hint ? `${key}-ghi` : undefined, onBlur: () => leave(key) });
  const text = (key: string, className = '', hint?: string, label = limits[key]?.label) => <div className={className}><label className="label" htmlFor={key}>{label}</label><input {...aria(key, hint)} className="field" value={values[key] ?? ''} onChange={(e) => set(key, e.target.value)} />{note(key, hint)}</div>;
  const number = (key: string, unit = '', hint?: string) => <div key={key}><label className="label" htmlFor={key}>{limits[key]?.label}{unit && ` (${unit})`}</label><input {...aria(key, hint)} inputMode="numeric" className="field" value={MONEY.includes(key) ? group(values[key] ?? '') : (values[key] ?? '')} onChange={(e) => set(key, digits(e.target.value))} />{note(key, hint)}</div>;

  if (!setup.data) return setup.error ? <ErrorNote text={setup.error} /> : <div className="wait h-96" />;
  if (done && !initial) {
    return (
      <div role="status" className="panel grid gap-4"><h2>Đã thêm {done.title}</h2>
        <p>{done.status === 'APPROVED' ? 'Căn đang hiển thị cho khách và được hệ chuyên gia gợi ý ngay.' : 'Căn đang chờ duyệt, khách chưa thấy.'}</p>
        {!!done.issues?.length && <Issues list={done.issues} />}
        <div className="flex flex-wrap gap-2"><button type="button" className="btn" onClick={() => location.reload()}>Thêm căn khác</button><Link className="btn-quiet" href={`${back === '/host' ? '/host/properties' : back}/${done.id}`}>Sửa căn này</Link><Link className="btn-quiet" href={back}>Về danh sách</Link></div>
      </div>
    );
  }
  const groups = [...new Set(setup.data.amenities.map((a) => a.group))];
  const waiting = shots.some((s) => s.busy);
  return (
    <form ref={form} onSubmit={submit} noValidate className="grid gap-5">
      {draft && <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-pale px-4 py-3"><p>Đang làm tiếp căn bạn điền dở lần trước.</p><button type="button" className="btn-quiet" onClick={() => { keep(draftKey, null); dirty.current = false; setDraft(null); location.reload(); }}>Bỏ, điền lại từ đầu</button></div>}
      <Section title="Thông tin chính">
        <div className="grid gap-4 sm:grid-cols-2">
          {hosts && <div className="sm:col-span-2"><Select label="Chủ nhà" wrong={errors.hostId ? 'hostId-ghi' : undefined} value={host} onChange={(v) => { touch(); setHost(v); setErrors((e) => ({ ...e, hostId: '' })); }} options={[{ value: '', label: 'Chọn chủ nhà' }, ...hosts.filter((h) => h.active).map((h) => ({ value: h.id, label: `${h.fullName}, ${h.email}` }))]} />{errors.hostId ? note('hostId') : <p className="mt-1 text-sm text-mute">Chưa có tài khoản? <Link className="text-sea underline underline-offset-4" href="/admin/hosts">Thêm chủ nhà</Link></p>}</div>}
          {text('title', '', initial ? undefined : from ? `Căn gốc: ${from.title}` : 'Ví dụ: Villa Đồi Thông')}
          <Select label="Loại nhà" value={values.type} onChange={(v) => set('type', v)} options={[{ value: 'HOMESTAY', label: 'Homestay' }, { value: 'VILLA', label: 'Villa' }]} />
        </div>
        <div><label className="label" htmlFor="description">{limits.description?.label}</label><textarea {...aria('description', true)} rows={6} className="field" value={values.description ?? ''} onChange={(e) => set('description', e.target.value)} />{note('description', `${(values.description ?? '').trim().length} ký tự. Nên nói căn nhà hợp với ai, có gì đặc biệt, cách đi lại.`)}
          {!(values.description ?? '').trim() && <button type="button" className="btn-quiet mt-2" onClick={describe}>Viết giúp từ thông tin đã điền</button>}</div>
      </Section>
      <Section title="Vị trí">
        <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div><label className="label" htmlFor="city">{limits.city?.label}</label><Suggest {...aria('city')} value={values.city ?? ''} options={setup.data.cities} onChange={(v) => set('city', v)} />{note('city')}</div>
          {text('address')}
          <div className="sm:col-span-2"><PointMap at={place && place.text === (values.point ?? '').trim() ? place : null} address={values.address ?? ''} city={values.city ?? ''} pick={(p) => { const text = `${p.latitude}, ${p.longitude}`; set('point', text); setPlace({ ...p, text }); }} /></div>
          <div className="sm:col-span-2"><label className="label" htmlFor="point">Tọa độ</label><input {...aria('point', true)} className="field" value={values.point ?? ''} placeholder="11.9320, 108.4300" onChange={(e) => set('point', e.target.value)} onBlur={() => { if (values.point) void locate(); }} />
            {note('point', place && place.text === (values.point ?? '').trim() ? <>Vĩ độ {place.latitude}, kinh độ {place.longitude}. <a className="text-sea underline underline-offset-4" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${place.latitude},${place.longitude}`}>Xem trên Google Maps</a></> : 'Tự điền khi bạn đặt ghim. Có sẵn tọa độ hoặc liên kết Google Maps thì dán vào đây.')}</div>
          <div className="sm:col-span-2"><label className="label" htmlFor="mapUrl">{limits.mapUrl?.label} (không bắt buộc)</label><input {...aria('mapUrl', true)} className="field" value={values.mapUrl ?? ''} placeholder="https://maps.app.goo.gl/…" onChange={(e) => set('mapUrl', e.target.value)} onBlur={() => void fromLink()} />
            {note('mapUrl', <>Dán liên kết để khách được chỉ đường tới đúng địa điểm có tên. Trong Google Maps, mở căn nhà, bấm Chia sẻ rồi sao chép liên kết. {(values.title ?? '').trim() && <a className="text-sea underline underline-offset-4" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([values.title, values.address, values.city].map((v) => v?.trim()).filter(Boolean).join(', '))}`}>Tìm căn này trên Google Maps</a>}</>)}</div>
        </div>
      </Section>
      <Section title="Sức chứa"><div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">{COUNTS.map((k) => number(k, '', k === 'areaM2' ? 'Chưa biết thì để trống' : undefined))}</div></Section>
      <Section title="Giá" text="Giá cả căn cho một đêm, tính bằng đồng."><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{number('basePrice', '₫')}{number('weekendPrice', '₫', 'Đêm thứ Sáu và thứ Bảy. Để trống nếu bằng giá ngày thường.')}{number('cleaningFee', '₫', 'Thu một lần mỗi đơn')}{number('depositPercent')}</div></Section>
      <Section title="Tiện ích" text="Hệ chuyên gia dựa vào phần này để gợi ý căn cho khách, nên hãy chọn đủ.">
        {groups.map((g) => <fieldset key={g}><legend className="label">{g}</legend><div className="grid grid-cols-2 gap-x-3 sm:grid-cols-3 xl:grid-cols-4">{setup.data!.amenities.filter((a) => a.group === g).map((a) => <label key={a.code} className="flex min-h-11 cursor-pointer items-center gap-2.5"><input type="checkbox" checked={has.has(a.code)} onChange={(e) => { touch(); const next = new Set(has); if (e.target.checked) next.add(a.code); else next.delete(a.code); setHas(next); }} />{a.name}</label>)}</div></fieldset>)}
      </Section>
      <Section title="Ảnh và video" text="Ảnh đầu tiên là ảnh đại diện. Kéo ảnh để đổi thứ tự."><PhotoPicker shots={shots} change={(f) => { touch(); setShots(f); }} /></Section>
      {!!(done ?? initial)?.issues?.length && <Issues list={(done ?? initial)!.issues!} />}
      <div className="form-bar sticky bottom-3 z-10 flex flex-wrap items-center gap-x-4 gap-y-2 rounded-3xl bg-card p-3 pl-5 shadow-high">
        {hosts && <label className="flex min-w-0 cursor-pointer items-center gap-2.5 max-sm:flex-1"><input type="checkbox" checked={publish} onChange={(e) => setPublish(e.target.checked)} />Cho khách thấy ngay</label>}
        {error ? <p role="alert" className="min-w-0 text-coral-ink max-sm:-order-1 max-sm:basis-full sm:flex-1">{error}</p> : done ? <p role="status" className="min-w-0 font-medium max-sm:-order-1 max-sm:basis-full sm:flex-1">Đã lưu thay đổi</p> : null}
        <div className="ml-auto flex gap-2"><Link href={back} className="btn-quiet">{done ? 'Về danh sách' : 'Hủy'}</Link><button className="btn" disabled={busy || waiting}>{waiting ? 'Đang tải ảnh…' : busy ? 'Đang lưu…' : initial ? 'Lưu thay đổi' : hosts ? 'Thêm căn' : 'Gửi duyệt'}</button></div>
      </div>
    </form>
  );
}
export const Issues = ({ list }: { list: string[] }) => <div className="rounded-2xl bg-coral-soft px-4 py-3 text-coral-ink"><b>Nên xem lại</b><ul className="mt-1 list-disc pl-5">{list.map((t) => <li key={t}>{t}</li>)}</ul></div>;
