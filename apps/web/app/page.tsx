'use client';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { type FormEvent, Suspense, useEffect, useState } from 'react';
import { ErrorNote, Rating } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { addDays, money, todayIso, TYPE } from '@/lib/format';
import type { Catalogue, Criterion, Option, SearchItem, SearchResult } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

type Params = URLSearchParams;

/** Ghép bộ lọc trên địa chỉ trang với danh mục tiêu chí thành yêu cầu gửi API. */
function toRequest(p: Params, { criteria, places }: Catalogue) {
  const place = places.find((x) => x.key === p.get('place'));
  const chosen: Record<string, unknown> = {};
  for (const c of criteria) {
    const values = p.getAll(c.key).filter(Boolean);
    if (!values.length) continue;
    chosen[c.key] = c.kind === 'multi' ? values : c.kind === 'number' ? Number(values[0]) : values[0];
  }
  return {
    criteria: chosen, checkIn: p.get('checkIn') || undefined, checkOut: p.get('checkOut') || undefined, sort: p.get('sort') || undefined, page: Number(p.get('page')) || undefined,
    ...(place && { latitude: place.latitude, longitude: place.longitude }),
  };
}

function Search() {
  const router = useRouter();
  const params = useSearchParams();
  const raw = params.toString();
  const { data: catalogue, error: catalogueError } = useLoad<Catalogue>('/search/criteria');
  const [result, setResult] = useState<SearchResult | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);
  const [checkIn, setCheckIn] = useState(params.get('checkIn') ?? '');

  // Bộ lọc nằm trên địa chỉ trang nên quay lại hay gửi liên kết vẫn giữ nguyên
  useEffect(() => {
    if (!catalogue) return;
    let live = true;
    setBusy(true);
    api<SearchResult>('/search', { body: toRequest(new URLSearchParams(raw), catalogue) })
      .then((r) => { if (live) { setResult(r); setError(''); } })
      .catch((e) => { if (live) setError(errorText(e)); })
      .finally(() => { if (live) setBusy(false); });
    return () => { live = false; };
  }, [raw, catalogue]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const p = new URLSearchParams();
    for (const [k, v] of new FormData(e.currentTarget)) if (v) p.append(k, String(v));
    router.push(`/?${p}`, { scroll: false });
  }
  const goto = (page: number) => { const p = new URLSearchParams(raw); p.set('page', String(page)); router.push(`/?${p}`); };
  const value = (k: string) => params.get(k) ?? '';
  const select = (name: string, label: string, options: Option[]) => (
    <label key={name}><span className="label">{label}</span><select className="field" name={name} defaultValue={value(name)}><option value="">Không chọn</option>{options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
  );
  const input = (c: Criterion) => {
    if (c.kind === 'number') return <label key={c.key}><span className="label">{c.label}</span><input className="field" type="number" name={c.key} min={c.min} max={c.max} step={c.step} defaultValue={value(c.key)} /></label>;
    if (c.kind === 'select') return select(c.key, c.label, c.options ?? []);
    return <div key={c.key} className="col-span-2 grid grid-cols-2 gap-x-3 gap-y-1.5 text-sm">{c.options?.map((o) => <label key={o.value} className="flex items-start gap-2"><input type="checkbox" name={c.key} value={o.value} defaultChecked={params.getAll(c.key).includes(o.value)} className="mt-1 accent-pine" />{o.label}</label>)}</div>;
  };
  const sections = [...new Set(catalogue?.criteria.map((c) => c.section))];
  if (!catalogue) return catalogueError ? <ErrorNote text={catalogueError} /> : <p className="text-mute">Đang tải…</p>;

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <form key={raw} onSubmit={submit} className="panel grid h-fit gap-5">
        <h1>Tìm nhà nguyên căn</h1>
        <div className="grid grid-cols-2 gap-3">
          <label><span className="label">Nhận phòng</span><input className="field" type="date" name="checkIn" min={todayIso()} value={checkIn} onChange={(e) => setCheckIn(e.target.value)} /></label>
          <label><span className="label">Trả phòng</span><input className="field" type="date" name="checkOut" min={addDays(checkIn || todayIso(), 1)} defaultValue={value('checkOut')} required={!!checkIn} /></label>
        </div>
        {sections.map((section) => <fieldset key={section} className="grid grid-cols-2 gap-3"><legend className="mb-2 font-semibold">{section}</legend>{catalogue.criteria.filter((c) => c.section === section).map(input)}</fieldset>)}
        {select('place', 'Tính khoảng cách từ', catalogue.places.map((p) => ({ value: p.key, label: p.label })))}
        {select('sort', 'Sắp xếp', catalogue.sorts)}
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
