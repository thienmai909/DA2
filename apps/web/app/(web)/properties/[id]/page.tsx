'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';
import { Calendar } from '@/components/calendar';
import { useSession } from '@/components/session';
import { Photo } from '@/components/photo';
import { ErrorNote, Rating } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { date, money, TYPE } from '@/lib/format';
import type { Booking, Media, Property, Range } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const Panorama = dynamic(() => import('@/components/panorama'), { ssr: false });
interface Quote { available: boolean; nights: number; subtotal: number; cleaningFee: number; total: number; depositAmount: number }
interface Review { id: string; rating: number; comment: string; hostReply: string | null; createdAt: string; guest: { fullName: string } }

function Gallery({ media, title }: { media: Media[]; title: string }) {
  const [index, setIndex] = useState(0);
  const m = media[index];
  if (!m) return null;
  const youtube = m.url.match(/^https:\/\/(?:www\.youtube\.com\/watch\?v=|youtu\.be\/)([\w-]{11})/)?.[1];
  const label = { IMAGE: 'Ảnh', PANORAMA: 'Ảnh 360°', VIDEO: 'Video' };
  return (
    <div>
      <div className="aspect-[4/3] relative overflow-hidden rounded-[28px] bg-foam shadow-mid sm:aspect-video">
        {m.kind === 'PANORAMA' ? <Panorama url={m.url} caption={m.caption} />
          : m.kind === 'VIDEO' ? (youtube ? <iframe className="h-full w-full" src={`https://www.youtube-nocookie.com/embed/${youtube}`} title={m.caption || 'Video'} allowFullScreen /> : <video className="h-full w-full" src={m.url} controls />)
            : <Photo src={m.url} alt={m.caption || title} sizes="(min-width: 1024px) 65vw, 100vw" first />}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">{media.map((x, i) => <button key={x.id ?? i} className="btn-quiet" aria-pressed={i === index} onClick={() => setIndex(i)}>{label[x.kind]} {media.slice(0, i + 1).filter((y) => y.kind === x.kind).length}</button>)}</div>
    </div>
  );
}

function Detail() {
  const { id } = useParams<{ id: string }>();
  const params = useSearchParams();
  const router = useRouter();
  const { user } = useSession();
  const property = useLoad<Property>(`/properties/${id}`);
  const calendar = useLoad<Range[]>(`/properties/${id}/calendar`);
  const reviews = useLoad<Review[]>(`/properties/${id}/reviews`);
  const [stay, setStay] = useState([params.get('checkIn') ?? '', params.get('checkOut') ?? ''] as [string, string]);
  const [guests, setGuests] = useState(params.get('guests') ?? '2');
  const [note, setNote] = useState('');
  const [quote, setQuote] = useState<Quote | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [checkIn, checkOut] = stay;

  useEffect(() => {
    setQuote(null);
    setError('');
    if (!checkIn || !checkOut) return;
    let live = true;
    api<Quote>(`/properties/${id}/quote?checkIn=${checkIn}&checkOut=${checkOut}`).then((q) => { if (live) setQuote(q); }).catch((e) => { if (live) setError(errorText(e)); });
    return () => { live = false; };
  }, [id, checkIn, checkOut]);

  async function book() {
    setBusy(true);
    try {
      const b = await api<Booking>('/bookings', { body: { propertyId: id, checkIn, checkOut, guests: Number(guests), note } });
      router.push(`/bookings/${b.id}`);
    } catch (e) {
      setError(errorText(e));
      calendar.reload();
      setBusy(false);
    }
  }

  const p = property.data;
  if (!p) return property.error ? <ErrorNote text={property.error} /> : <p className="text-mute">Đang tải…</p>;
  const back = `/properties/${id}?${new URLSearchParams({ checkIn, checkOut, guests })}`;
  return (
    <div className="grid gap-8 pt-8 lg:grid-cols-[1fr_380px] ">
      <div className="grid h-fit min-w-0 gap-10">
        <div><h1>{p.title}</h1><p className="text-mute">{TYPE[p.type]}, {p.address}</p><Rating avg={p.ratingAvg} count={p.ratingCount} /></div>
        {p.status !== 'APPROVED' && <p className="rounded-2xl bg-coral-soft px-4 py-3">Căn này chưa hiển thị với khách.</p>}
        <Gallery media={p.media} title={p.title} />
        <section className="grid gap-2"><h2>Giới thiệu</h2><p className="whitespace-pre-line">{p.description}</p><p className="text-sm">{p.bedrooms} phòng ngủ, {p.beds} giường, {p.bathrooms} phòng tắm, {p.areaM2} m², tối đa {p.maxGuests} khách. Chủ nhà: {p.host.fullName}.</p></section>
        <section><h2 className="mb-2">Tiện ích</h2><ul className="flex flex-wrap gap-2">{p.amenities.map((a) => <li key={a.code} className="rounded-full bg-white px-4 py-2 shadow-low">{a.name}</li>)}</ul></section>
        <section className="grid gap-3"><h2>Đánh giá từ khách đã ở</h2>
          <ErrorNote text={reviews.error} />
          {reviews.data?.length === 0 && <p className="text-sm text-mute">Chưa có đánh giá nào.</p>}
          {reviews.data?.map((r) => <article key={r.id} className="panel"><p className="text-sm"><b>{r.guest.fullName}</b> <span className="text-coral-ink">{'★'.repeat(r.rating)}</span> <span className="text-mute">{date(r.createdAt)}</span></p><p className="mt-1">{r.comment}</p>{r.hostReply && <p className="mt-2 border-l-4 border-turquoise pl-3 text-sm">Chủ nhà trả lời: {r.hostReply}</p>}</article>)}
        </section>
      </div>
      <aside id="dat-phong" className="panel grid h-fit scroll-mt-4 gap-4 overflow-hidden pt-0! shadow-high lg:sticky lg:top-6">
        <p className="depths -mx-5 px-5 py-5 sm:-mx-6 sm:px-6"><b className="font-display text-3xl">{money(p.basePrice)}</b> / đêm{p.weekendPrice && <span className="block text-sm text-pale">Đêm thứ Sáu, thứ Bảy: {money(p.weekendPrice)}</span>}</p>
        <Calendar busy={calendar.data ?? []} checkIn={checkIn} checkOut={checkOut} onChange={(a, b) => setStay([a, b])} />
        <ErrorNote text={calendar.error} />
        {checkIn && checkOut && <p className="text-sm font-medium">Từ {date(checkIn)} đến {date(checkOut)}</p>}
        <label><span className="label">Số khách</span><input className="field" type="number" min={1} max={p.maxGuests} value={guests} onChange={(e) => setGuests(e.target.value)} /></label>
        <label><span className="label">Lời nhắn cho chủ nhà</span><textarea className="field" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} /></label>
        {quote && (quote.available ? <dl className="grid grid-cols-[1fr_auto] gap-y-1 text-sm"><dt>{quote.nights} đêm</dt><dd>{money(quote.subtotal)}</dd><dt>Phí dọn dẹp</dt><dd>{money(quote.cleaningFee)}</dd><dt className="font-semibold">Tổng</dt><dd className="font-semibold">{money(quote.total)}</dd><dt>Đặt cọc trước</dt><dd>{money(quote.depositAmount)}</dd></dl> : <ErrorNote text="Căn này đã kín trong khoảng ngày bạn chọn." />)}
        <ErrorNote text={error} />
        {user ? <button className="btn-go" disabled={busy || !quote?.available || !Number(guests)} onClick={book}>{checkIn && checkOut ? 'Đặt phòng' : 'Chọn ngày để đặt'}</button> : <Link className="btn-go" href={`/login?next=${encodeURIComponent(back)}`}>Đăng nhập để đặt</Link>}
      </aside>
      {/* Điện thoại: khung đặt phòng nằm dưới cùng trang, thanh này đưa khách tới thẳng đó */}
      <div className="fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 bg-white px-4 py-3 shadow-[0_-10px_30px_-8px_rgb(0_49_58/0.35)] lg:hidden"><p><b className="text-lg">{money(p.basePrice)}</b> / đêm</p><a href="#dat-phong" className="btn-go">Chọn ngày</a></div>
    </div>
  );
}
export default function Page() { return <Suspense><Detail /></Suspense>; }
