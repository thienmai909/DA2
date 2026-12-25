'use client';
import { Count } from '@/components/count';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { type ReactNode, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Calendar } from '@/components/calendar';
import { useSession } from '@/components/session';
import { Gallery } from '@/components/gallery';
import { Missing } from '@/components/missing';
import { ErrorNote, Loading, Rating } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { date, money, place, TYPE } from '@/lib/format';
import type { Booking, Property, Range } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

interface Quote { available: boolean; nights: number; subtotal: number; cleaningFee: number; total: number; depositAmount: number }
interface Review { id: string; rating: number; comment: string; hostReply: string | null; createdAt: string; guest: { fullName: string } }

const ICON = {
  guests: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 6.5M17.5 14.5A6 6 0 0 1 21 20',
  room: 'M6 21V4.5A1.5 1.5 0 0 1 7.5 3h9A1.5 1.5 0 0 1 18 4.5V21M4 21h16M14.5 12v.01',
  bed: 'M3 18v-5.5A2.5 2.5 0 0 1 5.5 10h13a2.5 2.5 0 0 1 2.5 2.5V18M3 15.5h18M5 10V7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v3',
  bath: 'M4 12h16v2a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-2ZM6 12V6a2.5 2.5 0 0 1 5 0M8.5 19 7.5 21M15.5 19l1 2',
  area: 'M4 9V4h5M20 15v5h-5M4 4l6.5 6.5M20 20l-6.5-6.5',
};
const Fact = ({ icon, value, label, wide }: { icon: keyof typeof ICON; value: string; label: string; wide?: boolean }) => <li className={`flex items-center gap-3 rounded-2xl bg-foam p-3 ${wide ? 'max-sm:col-span-2' : ''}`}><svg viewBox="0 0 24 24" aria-hidden="true" className="size-6 shrink-0 text-sea" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICON[icon]} /></svg><span className="leading-tight"><b className="block font-display text-xl leading-tight">{value}</b><span className="text-sm whitespace-nowrap text-mute">{label}</span></span></li>;
const Check = () => <svg viewBox="0 0 20 20" aria-hidden="true" className="mt-1 size-4 shrink-0 text-sea" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m4 10.5 4 4 8-9" /></svg>;
const Box = ({ title, id, children }: { title: string; id?: string; children: ReactNode }) => <section id={id} className="panel rise scroll-mt-24"><h2 className="mb-3">{title}</h2>{children}</section>;
const Stars = ({ n }: { n: number }) => <span role="img" aria-label={`${n} trên 5 sao`} className="tracking-wide text-coral-ink">{'★'.repeat(n)}<span aria-hidden="true" className="opacity-30">{'★'.repeat(5 - n)}</span></span>;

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
  // Chọn đủ hai ngày thì lịch thu lại, để giá và nút đặt nằm gọn trong màn hình
  const [picking, setPicking] = useState(!checkIn || !checkOut);
  const dates = useRef<HTMLButtonElement>(null);
  // Điện thoại: khi khung đặt phòng đã nằm trong màn hình thì ẩn thanh dưới, tránh hai nút giống nhau
  const [near, setNear] = useState(false);
  const watcher = useRef<IntersectionObserver>(null);
  const panel = useCallback((el: HTMLElement | null) => {
    watcher.current?.disconnect();
    if (!el) return;
    watcher.current = new IntersectionObserver(([e]) => setNear(e!.isIntersecting), { rootMargin: '0px 0px -45% 0px' });
    watcher.current.observe(el);
  }, []);
  function pick(a: string, b: string) {
    setStay([a, b]);
    if (a && b) { setPicking(false); requestAnimationFrame(() => dates.current?.focus({ preventScroll: true })); }
  }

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
  if (!p) return property.error ? <Missing title="Không mở được căn này" text={property.error} /> : <div className="pt-8"><Loading rows={6} /></div>;
  const back = `/properties/${id}?${new URLSearchParams({ checkIn, checkOut, guests })}`;
  const ready = !!quote?.available && !picking;
  const action = (text: string) => (user ? <button type="button" className="btn-go" disabled={busy || !quote?.available || !Number(guests)} onClick={book}>{busy ? 'Đang giữ chỗ…' : text}</button> : <Link className="btn-go" href={`/login?next=${encodeURIComponent(back)}`}>Đăng nhập để đặt</Link>);
  return (
    <div className="grid grid-cols-1 gap-8 pt-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="grid h-fit grid-cols-1 gap-5">
        <div><h1>{p.title}</h1><p className="mt-1 text-lg">{TYPE[p.type]} nguyên căn, {place(p)}</p>{p.ratingCount > 0 ? <a href="#danh-gia" className="inline-flex min-h-11 items-center underline decoration-cadet underline-offset-4 hover:text-sea sm:min-h-0"><Rating avg={p.ratingAvg} count={p.ratingCount} /></a> : <Rating avg={0} count={0} />}</div>
        {p.status !== 'APPROVED' && <p className="rounded-2xl bg-coral-soft px-4 py-3 text-coral-ink">Căn này chưa hiển thị với khách.</p>}
        <Gallery media={p.media} title={p.title} />
        <Box title="Giới thiệu">
          <ul className="mb-4 grid grid-cols-2 gap-2 sm:grid-cols-5"><Fact icon="guests" value={String(p.maxGuests)} label="khách tối đa" wide /><Fact icon="room" value={String(p.bedrooms)} label="phòng ngủ" /><Fact icon="bed" value={String(p.beds)} label="giường" /><Fact icon="bath" value={String(p.bathrooms)} label="phòng tắm" /><Fact icon="area" value={p.areaM2.toLocaleString('vi-VN')} label="mét vuông" /></ul>
          <p className="max-w-[70ch] whitespace-pre-line">{p.description}</p>
          <p className="mt-4 flex items-center gap-3 border-t border-line pt-4"><span aria-hidden="true" className="grid size-11 shrink-0 place-items-center rounded-full bg-act font-bold text-on-act">{p.host.fullName.trim().split(' ').at(-1)?.[0]?.toUpperCase()}</span><span><span className="block text-sm text-mute">Chủ nhà</span><b>{p.host.fullName}</b></span></p>
        </Box>
        {p.amenities.length > 0 && <Box title="Tiện ích"><ul className="grid grid-cols-2 gap-x-4 gap-y-2.5 sm:grid-cols-3">{p.amenities.map((a) => <li key={a.code} className="flex gap-2"><Check />{a.name}</li>)}</ul></Box>}
        <Box title="Vị trí"><div className="flex flex-wrap items-center justify-between gap-3"><p>{place(p)}</p><a className="btn-quiet" target="_blank" rel="noreferrer" href={`https://www.google.com/maps?q=${p.latitude},${p.longitude}`}>Mở Google Maps</a></div></Box>
        <Box title="Cần biết khi đặt"><ul className="grid gap-2.5"><li className="flex gap-2"><Check /><span>Đặt cọc {p.depositPercent}% để giữ chỗ, phần còn lại trả khi nhận phòng.</span></li><li className="flex gap-2"><Check /><span>Hủy trước ngày nhận phòng từ 7 ngày: hoàn đủ tiền cọc.</span></li><li className="flex gap-2"><Check /><span>Hủy trước từ 3 đến 6 ngày: hoàn một nửa. Muộn hơn thì không hoàn cọc.</span></li></ul></Box>
        <Box title="Đánh giá từ khách đã ở" id="danh-gia">
          <ErrorNote text={reviews.error} />
          {reviews.data?.length === 0 && <p className="text-mute">Chưa có đánh giá. Chỉ khách đã ở mới viết được đánh giá.</p>}
          <ul>{reviews.data?.map((r) => <li key={r.id} className="border-line py-4 not-first:border-t first:pt-0 last:pb-0"><p className="flex flex-wrap items-baseline gap-x-3"><b>{r.guest.fullName}</b><Stars n={r.rating} /><span className="text-sm text-mute">{date(r.createdAt)}</span></p>{r.comment && <p className="mt-1 max-w-[70ch] break-words">{r.comment}</p>}{r.hostReply && <p className="mt-2 max-w-[70ch] border-l-4 border-turquoise pl-3 break-words"><span className="block text-sm text-mute">Chủ nhà trả lời</span>{r.hostReply}</p>}</li>)}</ul>
        </Box>
      </div>
      <aside id="dat-phong" ref={panel} className="panel grid h-fit scroll-mt-4 gap-4 overflow-hidden pt-0! shadow-high lg:sticky lg:top-20">
        <p className="depths -mx-5 px-5 py-5 sm:-mx-6 sm:px-6"><b className="font-display text-3xl">{money(p.basePrice)}</b> / đêm{p.weekendPrice && <span className="block text-sm text-mist">Đêm thứ Sáu, thứ Bảy: {money(p.weekendPrice)}</span>}</p>
        {picking ? <Calendar busy={calendar.data ?? []} checkIn={checkIn} checkOut={checkOut} onChange={pick} />
          : <button ref={dates} type="button" onClick={() => setPicking(true)} className="grid grid-cols-2 overflow-hidden rounded-2xl border border-cadet text-left hover:border-sea hover:bg-foam"><span className="px-4 py-2.5"><span className="block text-sm text-mute">Nhận phòng</span><b>{date(checkIn)}</b></span><span className="border-l border-line px-4 py-2.5"><span className="block text-sm text-mute">Trả phòng</span><b>{date(checkOut)}</b></span><span className="col-span-2 border-t border-line px-4 py-2 text-center text-sm font-medium text-sea">Đổi ngày</span></button>}
        <ErrorNote text={calendar.error} />
        <Count label="Số khách" max={p.maxGuests} value={guests} onChange={setGuests} />
        {!picking && <label><span className="label">Lời nhắn cho chủ nhà (không bắt buộc)</span><textarea className="field" rows={2} maxLength={500} value={note} placeholder="Giờ đến, có trẻ nhỏ, cần thêm chăn…" onChange={(e) => setNote(e.target.value)} /></label>}
        {quote && (quote.available ? <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-y-1"><dt>Tiền phòng {quote.nights} đêm</dt><dd className="text-right">{money(quote.subtotal)}</dd>{quote.cleaningFee > 0 && <><dt>Phí dọn dẹp</dt><dd className="text-right">{money(quote.cleaningFee)}</dd></>}<dt className="mt-1 border-t border-line pt-2 text-lg font-bold">Tổng tiền</dt><dd className="mt-1 border-t border-line pt-2 text-right text-lg font-bold">{money(quote.total)}</dd><dt>Đặt cọc hôm nay</dt><dd className="text-right">{money(quote.depositAmount)}</dd></dl> : <ErrorNote text="Căn này đã kín trong khoảng ngày bạn chọn. Hãy đổi ngày khác." />)}
        <ErrorNote text={error} />
        {action(checkIn && checkOut ? 'Đặt phòng' : 'Chọn ngày để đặt')}
      </aside>
      {/* Điện thoại: khung đặt phòng nằm dưới cùng trang. Thanh này đưa khách tới đó, chọn ngày xong thì đặt được ngay trên thanh. */}
      <div inert={near} className={`fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 bg-card px-4 py-3 shadow-high transition-transform duration-200 lg:hidden ${near ? 'translate-y-full' : ''}`}>{ready ? <><p className="leading-tight"><b className="text-lg">{money(quote!.total)}</b><span className="block text-sm text-mute">{quote!.nights} đêm, cọc {money(quote!.depositAmount)}</span></p>{action('Đặt phòng')}</> : <><p><b className="text-lg">{money(p.basePrice)}</b> / đêm</p><a href="#dat-phong" className="btn-go" onClick={() => setPicking(true)}>Chọn ngày</a></>}</div>
    </div>
  );
}
export default function Page() { return <Suspense><Detail /></Suspense>; }
