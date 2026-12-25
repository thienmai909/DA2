'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useEffect, useState } from 'react';
import { ErrorNote, Rating } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { addDays, money, todayIso, TYPE } from '@/lib/format';
import type { Amenity, SearchItem, SearchResult } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

// Điểm trung tâm để lọc khoảng cách, tọa độ gần đúng
const PLACES: Record<string, [string, number, number]> = {
  dalat: ['Hồ Xuân Hương, Đà Lạt', 11.942, 108.445], vungtau: ['Bãi Sau, Vũng Tàu', 10.339, 107.093], danang: ['Cầu Rồng, Đà Nẵng', 16.061, 108.227], sapa: ['Nhà thờ đá Sa Pa', 22.335, 103.842],
};
const NUMBERS = ['guests', 'children', 'elderly', 'minPrice', 'maxPrice', 'minBedrooms', 'radiusKm'];
type Query = Record<string, string | string[]>;

/** Bỏ ô trống, đổi số và điểm trung tâm thành dữ liệu API cần. */
function toRequest({ place, radiusKm, ...q }: Query) {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(q)) if (v.length) out[k] = NUMBERS.includes(k) || k === 'page' ? Number(v) : v;
  const p = PLACES[place as string];
  if (p) Object.assign(out, { latitude: p[1], longitude: p[2] }, radiusKm && { radiusKm: Number(radiusKm) });
  return out;
}

function Search() {
  const router = useRouter();
  const params = useSearchParams();
  const raw = params.toString();
  const amenities = useLoad<Amenity[]>('/amenities');
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [checkIn, setCheckIn] = useState(params.get('checkIn') ?? '');

  // Bộ lọc nằm trên địa chỉ trang nên quay lại hay gửi liên kết vẫn giữ nguyên
  useEffect(() => {
    let live = true;
    const p = new URLSearchParams(raw);
    const query: Query = Object.fromEntries([...p].filter(([k]) => k !== 'amenities'));
    query.amenities = p.getAll('amenities');
    setBusy(true);
    api<SearchResult>('/search', { body: toRequest(query) })
      .then((r) => { if (live) { setResult(r); setError(''); } })
      .catch((e) => { if (live) setError(errorText(e)); })
      .finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [raw]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const p = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) if (v) p.append(k, String(v));
    router.push(`/?${p}`, { scroll: false });
  }
  const goto = (page: number) => { const p = new URLSearchParams(raw); p.set('page', String(page)); router.push(`/?${p}`); };
  const value = (k: string) => params.get(k) ?? '';
  const number = (name: string, label: string, props: object = {}) => <label><span className="label">{label}</span><input className="field" type="number" name={name} min={0} defaultValue={value(name)} {...props} /></label>;
  const select = (name: string, label: string, options: [string, string][]) => (
    <label><span className="label">{label}</span><select className="field" name={name} defaultValue={value(name)}><option value="">Không chọn</option>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select></label>
  );

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <form key={raw} onSubmit={submit} className="panel grid h-fit gap-5">
        <h1>Tìm nhà nguyên căn</h1>
        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="mb-2 font-semibold">Chuyến đi của bạn</legend>
          {select('groupType', 'Đi cùng', [['family', 'Gia đình'], ['friends', 'Bạn bè'], ['couple', 'Cặp đôi'], ['company', 'Công ty']])}
          {select('purpose', 'Mục đích', [['relax', 'Nghỉ dưỡng'], ['party', 'Tiệc tùng'], ['work', 'Làm việc'], ['explore', 'Khám phá']])}
          <label><span className="label">Nhận phòng</span><input className="field" type="date" name="checkIn" min={todayIso()} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} /></label>
          <label><span className="label">Trả phòng</span><input className="field" type="date" name="checkOut" min={addDays(checkIn || todayIso(), 1)} defaultValue={value('checkOut')} required={!!checkIn} /></label>
          {number('guests', 'Tổng số khách', { min: 1, max: 60 })}
          {number('children', 'Trong đó trẻ em', { max: 60 })}
          {number('elderly', 'Người lớn tuổi', { max: 60 })}
        </fieldset>
        <fieldset className="grid grid-cols-2 gap-3">
          <legend className="mb-2 font-semibold">Bộ lọc</legend>
          {select('city', 'Thành phố', ['Đà Lạt', 'Vũng Tàu', 'Đà Nẵng', 'Sa Pa'].map((c) => [c, c]))}
          {select('propertyType', 'Loại nhà', Object.entries(TYPE))}
          {number('minPrice', 'Giá từ (₫/đêm)', { step: 50000 })}
          {number('maxPrice', 'Giá đến (₫/đêm)', { step: 50000 })}
          {number('minBedrooms', 'Phòng ngủ từ', { min: 1, max: 30 })}
          {number('radiusKm', 'Cách tối đa (km)', { min: 0.5, max: 500, step: 0.5 })}
          <div className="col-span-2">{select('place', 'Tính khoảng cách từ', Object.entries(PLACES).map(([k, p]) => [k, p[0]]))}</div>
        </fieldset>
        <fieldset>
          <legend className="mb-2 font-semibold">Tiện ích bắt buộc</legend>
          <div className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">
            {amenities.data?.map((a) => <label key={a.code} className="flex items-start gap-2"><input type="checkbox" name="amenities" value={a.code} defaultChecked={params.getAll('amenities').includes(a.code)} className="mt-1 accent-pine" />{a.name}</label>)}
          </div>
          <ErrorNote text={amenities.error} />
        </fieldset>
        {select('sort', 'Sắp xếp', [['match', 'Phù hợp nhất'], ['price', 'Giá thấp nhất'], ['distance', 'Gần nhất'], ['rating', 'Đánh giá cao nhất']])}
        <div className="flex gap-2"><button className="btn flex-1">Tìm nhà</button><Link href="/" className="btn-quiet" onClick={() => setCheckIn('')}>Xóa lọc</Link></div>
      </form>

      <section aria-busy={busy} className={`grid h-fit gap-4 ${busy && result ? 'opacity-60' : ''}`}>
        <ErrorNote text={error} />
        {!result && busy && <p className="text-mute">Đang tìm…</p>}
        {result && !error && <>
          <p aria-live="polite">{result.total ? `${result.total} căn phù hợp` : 'Không có căn nào khớp. Hãy bớt tiện ích bắt buộc, tăng ngân sách hoặc đổi ngày.'}</p>
          {result.relaxed && <p className="rounded-md bg-clay-soft px-3 py-2 text-sm">Không căn nào đạt hết khuyến nghị cho nhóm của bạn. Dưới đây là các căn vẫn đúng bộ lọc bạn chọn, kèm điểm chưa đạt.</p>}
          {result.inference.trace.length > 0 && <Trace result={result} />}
          {result.items.map((item) => <Card key={item.id} item={item} query={raw} />)}
          {result.total > result.pageSize && <div className="flex items-center justify-center gap-3">
            <button className="btn-quiet" disabled={result.page <= 1} onClick={() => goto(result.page - 1)}>Trang trước</button>
            <span className="text-sm">Trang {result.page}/{Math.ceil(result.total / result.pageSize)}</span>
            <button className="btn-quiet" disabled={result.page * result.pageSize >= result.total} onClick={() => goto(result.page + 1)}>Trang sau</button>
          </div>}
        </>}
      </section>
    </div>
  );
}

function Trace({ result }: { result: SearchResult }) {
  return (
    <details className="panel">
      <summary className="font-medium">Hệ thống đã suy luận thế nào ({result.inference.trace.length} luật được dùng)</summary>
      <ol className="mt-3 grid gap-3 text-sm">
        {result.inference.trace.map((t) => <li key={t.step} className="border-l-2 border-pine pl-3"><b>{t.rule}: {t.name}</b><br /><span className="text-mute">Vì {t.matched.join(' và ')}</span>{t.effects.length > 0 && <><br />Nên {t.effects.join('; ')}</>}</li>)}
      </ol>
    </details>
  );
}

function Card({ item, query }: { item: SearchItem; query: string }) {
  const from = new URLSearchParams(query);
  const keep = new URLSearchParams([...from].filter(([k]) => ['checkIn', 'checkOut', 'guests'].includes(k)));
  return (
    <article className="panel grid gap-4 p-0! sm:grid-cols-[220px_1fr]">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {item.cover ? <img src={item.cover} alt="" className="h-48 w-full rounded-t-lg object-cover sm:h-full sm:rounded-l-lg sm:rounded-tr-none" /> : <div className="hidden bg-pine-soft sm:block" />}
      <div className="grid min-w-0 gap-2 p-4 sm:pl-0">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0"><h2><Link href={`/properties/${item.id}?${keep}`} className="hover:text-pine hover:underline">{item.title}</Link></h2>
            <p className="text-sm text-mute">{TYPE[item.type]}, {item.city}{item.distanceKm !== null && `, cách ${item.distanceKm.toLocaleString('vi-VN')} km`}</p></div>
          {item.score !== null && <p className="shrink-0 rounded-md bg-pine px-2.5 py-1 text-center text-white"><b className="text-lg leading-none">{item.score}%</b><br /><span className="text-xs">phù hợp</span></p>}
        </div>
        <p className="text-sm">{item.bedrooms} phòng ngủ, {item.beds} giường, tối đa {item.maxGuests} khách, {item.areaM2} m²</p>
        <Rating avg={item.ratingAvg} count={item.ratingCount} />
        {item.failed.length > 0 && <p className="text-sm text-clay">Chưa đạt: {item.failed.join(', ')}</p>}
        {item.reasons.length > 0 && <ul className="text-sm">{item.reasons.slice(0, 3).map((r) => <li key={r.source + r.text}><span className="text-pine">✓</span> {r.text} <span className="text-mute">+{r.points}</span></li>)}</ul>}
        {item.missing.length > 0 && <p className="text-sm text-mute">Chưa có: {item.missing.slice(0, 2).map((r) => r.text.replace(/^Có /, '').toLowerCase()).join('; ')}</p>}
        <p className="mt-1"><b className="text-lg">{money(item.nightlyPrice)}</b> / đêm{item.total !== null && <span className="text-sm text-mute">, tổng {money(item.total)}</span>}</p>
      </div>
    </article>
  );
}

export default function Page() { return <Suspense><Search /></Suspense>; }
