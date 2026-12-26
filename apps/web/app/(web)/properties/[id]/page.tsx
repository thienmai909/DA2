'use client';
import { Count } from '@/components/count';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { type ReactNode, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { Calendar } from '@/components/calendar';
import { useSession } from '@/components/session';
import { Gallery, Viewer } from '@/components/gallery';
import { HOME_GRID, HomeCard } from '@/components/home-card';
import { WhenNear } from '@/components/when-near';
import { Missing } from '@/components/missing';
import { useWide } from '@/components/popup';
import { ErrorNote, Loading, Stars } from '@/components/ui';
import { api, errorText } from '@/lib/api';
import { date, money, place, TYPE } from '@/lib/format';
import { pointTo } from '@/lib/point';
import { MAX_COMPARE, toggleCompare, useCompare } from '@/lib/compare';
import { runSearch, useCatalogue } from '@/lib/search';
import type { Booking, Property, Range, SearchItem } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

const SpotMap = dynamic(() => import('@/components/map').then((m) => m.SpotMap), { ssr: false, loading: () => <div className="wait size-full" /> });

interface Quote { available: boolean; nights: number; subtotal: number; cleaningFee: number; total: number; depositAmount: number }
interface Review { id: string; rating: number; comment: string; hostReply: string | null; createdAt: string; guest: { fullName: string } }

const Fact = ({ value, label }: { value: string; label: string }) => <li className="min-w-0"><b className="block text-2xl leading-tight">{value}</b><span className="text-sm text-mute">{label}</span></li>;
const Check = () => <svg viewBox="0 0 20 20" aria-hidden="true" className="mt-1 size-4 shrink-0 text-sea" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="m4 10.5 4 4 8-9" /></svg>;
const Box = ({ title, id, className = '', children }: { title: string; id: string; className?: string; children: ReactNode }) => <section id={id} data-part="" className={`scroll-mt-14 border-t border-line pt-7 ${className}`}><h2 className="mb-4 text-3xl!">{title}</h2>{children}</section>;
const Row = ({ name, children }: { name: string; children: ReactNode }) => <div className="grid gap-x-6 border-b border-line py-3 last:border-0 sm:grid-cols-[13rem_minmax(0,1fr)]"><dt className="font-bold">{name}</dt><dd>{children}</dd></div>;

/** Mục lục dính dưới đầu trang, tự tô mục đang xem */
function Parts({ items }: { items: [string, string, string?][] }) {
  const [now, setNow] = useState(items[0]![0]);
  const row = useRef<HTMLElement>(null);
  const key = items.map(([id]) => id).join();
  useEffect(() => {
    const check = () => { const seen = key.split(',').filter((id) => { const el = document.getElementById(id); return el?.offsetHeight && el.getBoundingClientRect().top < 190; }); setNow(seen.at(-1) ?? key.split(',')[0]!); };
    check();
    addEventListener('scroll', check, { passive: true });
    return () => removeEventListener('scroll', check);
  }, [key]);
  useEffect(() => { const el = row.current?.querySelector<HTMLElement>('[aria-current]'); if (el) row.current!.scrollTo({ left: el.offsetLeft - (row.current!.clientWidth - el.clientWidth) / 2, behavior: 'smooth' }); }, [now]);
  return <nav ref={row} aria-label="Các mục của căn" className="tabs sticky top-16 z-10 bg-(--page) pt-2 max-sm:-mx-4 max-sm:px-4 md:top-17.5">{items.map(([id, text, extra]) => <a key={id} href={`#${id}`} aria-current={now === id ? 'location' : undefined} className={`tab flex items-center ${extra ?? ''}`}>{text}</a>)}</nav>;
}

/** Vài căn khác ở cùng thành phố, xếp theo đánh giá thật, không xen quảng cáo */
function Nearby({ city, self }: { city: string; self: string }) {
  const { catalogue } = useCatalogue();
  const [items, setItems] = useState<SearchItem[]>([]);
  useEffect(() => {
    if (!catalogue) return;
    let live = true;
    runSearch(`city=${encodeURIComponent(city)}&sort=rating&ads=0`, catalogue).then((r) => { if (live) setItems(r.items.filter((x) => x.id !== self).slice(0, 4)); }).catch(() => { /* phần gợi ý thêm, thiếu cũng không sao */ });
    return () => { live = false; };
  }, [catalogue, city, self]);
  if (!items.length) return null;
  return <section className="mt-14"><h2 className="mb-4 text-3xl!">Chỗ ở khác tại {city}</h2><div className={HOME_GRID}>{items.map((x) => <HomeCard key={x.id} item={x} />)}</div></section>;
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
  // Chọn đủ hai ngày thì lịch thu lại, để giá và nút đặt nằm gọn trong màn hình
  const [picking, setPicking] = useState(!checkIn || !checkOut);
  const dates = useRef<HTMLButtonElement>(null);
  const month = useRef<HTMLDivElement>(null);
  const go = useRef<HTMLDivElement>(null);
  // Khách vừa tự chọn xong ngày: khi có giá thì đưa nút đặt vào màn hình
  const chosen = useRef(false);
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
    chosen.current = !!a && !!b;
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

  const open = !!quote?.available;
  useEffect(() => {
    if (!open || !chosen.current) return;
    chosen.current = false;
    // Chờ khung vẽ xong giá rồi mới cuộn, nếu nút đã nằm trong màn hình thì trang đứng yên
    requestAnimationFrame(() => go.current?.scrollIntoView({ block: 'nearest', behavior: document.documentElement.hasAttribute('data-still') || matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }));
  }, [open]);
  /** Đưa khách tới lịch để chọn ngày */
  function askDates() { setPicking(true); requestAnimationFrame(() => pointTo(month.current)); }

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

  const wide = useWide();
  const compared = useCompare();
  const p = property.data;
  if (!p) return property.error ? <Missing title="Không mở được căn này" text={property.error} /> : <div className="pt-8"><Loading rows={6} /></div>;
  const back = `/properties/${id}?${new URLSearchParams({ checkIn, checkOut, guests })}`;
  const photos = p.media.filter((m) => m.kind === 'IMAGE'), tours = p.media.filter((m) => m.kind !== 'IMAGE');
  const ready = !!quote?.available && !picking;
  // Đang mở lịch thì lịch là việc chính, nên không đặt thêm nút màu cam cạnh đó
  const action = picking ? <p className="rounded-xl bg-foam px-4 py-3 text-center">Chọn đủ hai ngày để xem tổng tiền và đặt.</p>
    : !ready ? <button type="button" className="btn-main w-full" disabled={!quote && !error} onClick={askDates}>{quote || error ? 'Chọn ngày khác' : 'Đang tính giá…'}</button>
    : user ? <button type="button" className="btn-main w-full" data-ready="" disabled={busy || !Number(guests)} onClick={book}>{busy ? 'Đang giữ chỗ…' : 'Đặt phòng'}</button> : <Link className="btn-main w-full" data-ready="" href={`/login?next=${encodeURIComponent(back)}`}>Đăng nhập để đặt</Link>;
  return (
    <>
      <nav aria-label="Đường dẫn" className="flex items-center gap-2 pt-3 text-sm text-mute sm:pt-5"><Link href="/tim" className="flex min-h-11 items-center hover:text-sea">Tìm nhà</Link><span aria-hidden="true">/</span><Link href={`/tim?city=${encodeURIComponent(p.city)}`} className="flex min-h-11 items-center hover:text-sea">{p.city}</Link></nav>
      <header className="mb-5 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
        <div className="min-w-0"><h1>{p.title}</h1><p className="mt-1 text-lg text-mute">{TYPE[p.type]} nguyên căn, {place(p)}</p></div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
          {p.ratingCount > 0 ? <a href="#danh-gia" className="flex min-h-11 items-center gap-2.5"><b className="rounded-xl rounded-bl-none bg-act px-2.5 py-1 text-xl text-on-act">{p.ratingAvg.toLocaleString('vi-VN', { minimumFractionDigits: 1 })}</b><span className="underline decoration-cadet underline-offset-4">{p.ratingCount} đánh giá</span></a> : <span className="text-mute">Chưa có đánh giá</span>}
          <label className="opt"><input type="checkbox" checked={compared.some((x) => x.id === p.id)} disabled={compared.length >= MAX_COMPARE && !compared.some((x) => x.id === p.id)} onChange={() => toggleCompare(p)} />So sánh{compared.length > 0 && <Link href="/so-sanh" className="font-bold text-sea underline underline-offset-4">Xem {compared.length} căn</Link>}</label>
          {/* Máy tính: khung đặt phòng nằm dưới ảnh, nên có sẵn một nút ở đầu trang */}
          <button type="button" className="btn-main max-lg:hidden" onClick={() => (ready ? pointTo(go.current) : askDates())}>{ready ? 'Xem giá và đặt' : 'Chọn ngày để đặt'}</button>
        </div>
      </header>
      {p.status !== 'APPROVED' && <p className="mb-4 rounded-xl bg-coral-soft px-4 py-3 text-coral-ink">Căn này chưa hiển thị với khách.</p>}
      <Gallery media={photos} title={p.title} />
    <div className="grid grid-cols-1 gap-8 pt-4 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-10">
      <div className="grid h-fit grid-cols-1 gap-8">
        <Parts items={[['tong-quan', 'Tổng quan'], ...(tours.length ? [['xem-360', tours.some((m) => m.kind === 'PANORAMA') ? 'Xem 360°' : 'Video'] as [string, string]] : []), ['lich-trong', 'Lịch trống', 'max-md:hidden!'], ['vi-tri', 'Vị trí'], ['quy-dinh', 'Quy định'], ['danh-gia', 'Đánh giá']]} />
        <section id="tong-quan" className="-mt-3 scroll-mt-14">
          <ul className="grid grid-cols-3 gap-x-3 gap-y-4 rounded-[18px] bg-foam p-5 sm:grid-cols-5"><Fact value={String(p.maxGuests)} label="khách tối đa" /><Fact value={String(p.bedrooms)} label="phòng ngủ" /><Fact value={String(p.beds)} label="giường" /><Fact value={String(p.bathrooms)} label="phòng tắm" />{p.areaM2 === null ? <Fact value="Chưa rõ" label="diện tích" /> : <Fact value={p.areaM2.toLocaleString('vi-VN')} label="mét vuông" />}</ul>
          <p className="mt-5 max-w-[72ch] whitespace-pre-line">{p.description}</p>
          <p className="mt-5 flex items-center gap-3"><span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-act text-xl font-bold text-on-act">{p.host.fullName.trim().split(' ').at(-1)?.[0]?.toUpperCase()}</span><span className="leading-snug"><span className="block text-sm text-mute">Chủ nhà</span><b>{p.host.fullName}</b></span></p>
          {p.amenities.length > 0 && <><h3 className="mt-7 mb-3 text-xl font-bold">Tiện ích</h3><ul className="grid grid-cols-1 gap-x-6 gap-y-2.5 min-[420px]:grid-cols-2 sm:grid-cols-3">{p.amenities.map((a) => <li key={a.code} className="flex gap-2"><Check />{a.name}</li>)}</ul></>}
        </section>
        {tours.length > 0 && <Box title={tours.some((m) => m.kind === 'PANORAMA') ? 'Xem 360° và video' : 'Video'} id="xem-360"><Viewer media={tours} title={p.title} /></Box>}
        <Box title="Lịch trống" id="lich-trong" className="max-md:hidden">{wide && <Calendar months={2} busy={calendar.data ?? []} checkIn={checkIn} checkOut={checkOut} onChange={pick} />}</Box>
        <Box title="Vị trí" id="vi-tri">
          <p>{place(p)}</p>
          <WhenNear className="mt-3 h-72 sm:h-96"><SpotMap at={p} label={`Bản đồ vị trí ${p.title}`} /></WhenNear>
          {/* Có liên kết thì mở đúng địa điểm có tên, chưa có thì chỉ đường tới tọa độ */}
          <a className="btn-quiet mt-3" target="_blank" rel="noreferrer" href={p.mapUrl || `https://www.google.com/maps/dir/?api=1&destination=${p.latitude},${p.longitude}`}>{p.mapUrl ? 'Mở địa điểm trên Google Maps' : 'Chỉ đường bằng Google Maps'}</a>
        </Box>
        <Box title="Quy định" id="quy-dinh"><dl>
          <Row name="Sức chứa">Tối đa {p.maxGuests} khách, tính cả trẻ em</Row>
          <Row name="Đặt cọc">{p.depositPercent}% tổng tiền để giữ chỗ, phần còn lại trả khi nhận phòng</Row>
          <Row name="Hủy đơn">Trước ngày nhận phòng từ 7 ngày: hoàn đủ tiền cọc. Từ 3 đến 6 ngày: hoàn một nửa. Muộn hơn: không hoàn cọc.</Row>
        </dl></Box>
        <Box title="Đánh giá từ khách đã ở" id="danh-gia">
          <ErrorNote text={reviews.error} />
          {reviews.data?.length === 0 && <p className="text-mute">Chưa có đánh giá. Chỉ khách đã ở mới viết được đánh giá.</p>}
          <ul>{reviews.data?.map((r) => <li key={r.id} className="border-line py-4 not-first:border-t first:pt-0 last:pb-0"><p className="flex flex-wrap items-baseline gap-x-3"><b>{r.guest.fullName}</b><Stars n={r.rating} /><span className="text-sm text-mute">{date(r.createdAt)}</span></p>{r.comment && <p className="mt-1 max-w-[72ch] break-words">{r.comment}</p>}{r.hostReply && <p className="mt-2 max-w-[72ch] border-l-3 border-turquoise pl-4 break-words"><span className="block text-sm text-mute">Chủ nhà trả lời</span>{r.hostReply}</p>}</li>)}</ul>
        </Box>
      </div>
      <aside id="dat-phong" ref={panel} aria-label="Đặt phòng" className="panel grid h-fit scroll-mt-1 gap-4 shadow-mid [scrollbar-width:thin] lg:sticky lg:top-21.5 lg:max-h-[calc(100dvh-6.5rem)] lg:overflow-y-auto">
        <p><b className="text-3xl">{money(p.basePrice)}</b> / đêm{p.weekendPrice && <span className="block text-sm text-mute">Đêm thứ Sáu, thứ Bảy: {money(p.weekendPrice)}</span>}</p>
        {picking ? <div ref={month} className="scroll-mt-24 rounded-xl"><p className="mb-2 text-lg font-bold" aria-hidden="true">{checkIn && !checkOut ? 'Bạn trả phòng ngày nào?' : 'Bạn nhận phòng ngày nào?'}</p><Calendar busy={calendar.data ?? []} checkIn={checkIn} checkOut={checkOut} onChange={pick} /></div>
          : <button ref={dates} type="button" onClick={() => setPicking(true)} className="grid grid-cols-2 overflow-hidden rounded-xl border border-cadet text-left hover:border-sea hover:bg-foam"><span className="px-4 py-2.5"><span className="block text-sm text-mute">Nhận phòng</span><b>{date(checkIn)}</b></span><span className="border-l border-line px-4 py-2.5"><span className="block text-sm text-mute">Trả phòng</span><b>{date(checkOut)}</b></span><span className="col-span-2 border-t border-line px-4 py-2 text-center text-sm font-medium text-sea">Đổi ngày</span></button>}
        <ErrorNote text={calendar.error} />
        <Count label="Số khách" max={p.maxGuests} value={guests} onChange={setGuests} />
        {!picking && <details className="fold -my-2"><summary>Thêm lời nhắn cho chủ nhà</summary><textarea className="field mb-2" aria-label="Lời nhắn cho chủ nhà" rows={2} maxLength={500} value={note} placeholder="Giờ đến, có trẻ nhỏ, cần thêm chăn…" onChange={(e) => setNote(e.target.value)} /></details>}
        {quote && (quote.available ? <dl className="grid grid-cols-[minmax(0,1fr)_auto] gap-y-1"><dt>Tiền phòng {quote.nights} đêm</dt><dd className="text-right">{money(quote.subtotal)}</dd>{quote.cleaningFee > 0 && <><dt>Phí dọn dẹp</dt><dd className="text-right">{money(quote.cleaningFee)}</dd></>}<dt className="mt-1 border-t border-line pt-2 text-lg font-bold">Tổng tiền</dt><dd className="mt-1 border-t border-line pt-2 text-right text-lg font-bold">{money(quote.total)}</dd><dt className="font-bold">Đặt cọc hôm nay</dt><dd className="text-right font-bold">{money(quote.depositAmount)}</dd></dl> : <ErrorNote text="Căn này đã kín trong khoảng ngày bạn chọn. Hãy đổi ngày khác." />)}
        <ErrorNote text={error} />
        <div ref={go} className="grid scroll-mt-24 scroll-mb-5 gap-2 rounded-xl">{action}{ready && <p className="text-center text-sm">Bấm đặt <b>chưa trừ tiền</b>. Lịch được giữ tạm để bạn đặt cọc.</p>}</div>
      </aside>
      {/* Điện thoại: khung đặt phòng nằm dưới cùng trang. Thanh này đưa khách tới đó để xem lại ngày, số khách và giá rồi mới đặt, tránh lỡ tay đặt nhầm. */}
      <div inert={near} className={`fixed inset-x-0 bottom-0 z-10 flex items-center justify-between gap-3 bg-card px-4 py-3 shadow-high transition-transform duration-200 lg:hidden ${near ? 'translate-y-full' : ''}`}>{ready ? <><p className="leading-tight"><b className="text-lg">{money(quote!.total)}</b><span className="block text-sm text-mute">{quote!.nights} đêm, cọc {money(quote!.depositAmount)}</span></p><button type="button" className="btn-main min-h-13! px-5! text-lg!" onClick={() => pointTo(go.current)}>Xem lại và đặt</button></> : <><p><b className="text-lg">{money(p.basePrice)}</b> / đêm</p><button type="button" className="btn-main min-h-13! text-lg!" onClick={askDates}>Chọn ngày</button></>}</div>
    </div>
    <Nearby city={p.city} self={p.id} />
    </>
  );
}
export default function Page() { return <Suspense><Detail /></Suspense>; }
