'use client';
import { type FormEvent, useState } from 'react';
import { ask } from '@/lib/ask';
import { api, errorText } from '@/lib/api';
import { AD_STATUS, date, money } from '@/lib/format';
import type { AdOrder, AdPackage, Property } from '@/lib/types';
import { useLoad } from '@/lib/use-load';
import { Select } from './select';
import { ErrorNote } from './ui';

const running = (a: AdOrder) => a.status === 'ACTIVE' && new Date(a.endAt!) > new Date();
const expired = (a: AdOrder) => a.status === 'PENDING' && new Date(a.expiresAt) <= new Date();
const state = (a: AdOrder) => (expired(a) ? 'Quá hạn thanh toán' : a.status === 'ACTIVE' ? (!running(a) ? 'Đã hết hạn' : new Date(a.startAt!) > new Date() ? 'Chờ tới lượt' : 'Đang chạy') : AD_STATUS[a.status]);

function Orders({ orders, admin, action }: { orders: AdOrder[]; admin?: boolean; action: (a: AdOrder) => React.ReactNode }) {
  return (
    <ul className="grid gap-2">{orders.map((a) => (
      <li key={a.id} className="panel flex flex-wrap items-center justify-between gap-3 py-3!">
        <span className="min-w-0"><b>{a.property.title}</b><span className="block text-sm text-mute">{a.code}, {a.name}, {money(a.price)}{admin && `, ${a.host.fullName}`}</span>
          <span className="block text-sm">{state(a)}{a.startAt && a.status === 'ACTIVE' && `, ${date(a.startAt)} đến ${date(a.endAt!)}`}{a.refundAmount > 0 && `, hoàn ${money(a.refundAmount)}`}</span></span>
        {action(a)}
      </li>
    ))}</ul>
  );
}

export function HostAds({ homes }: { homes: Property[] }) {
  const packages = useLoad<AdPackage[]>('/host/ad-packages');
  const orders = useLoad<AdOrder[]>('/host/ads');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const open = homes.filter((h) => h.status === 'APPROVED');
  async function pay(id: string) { window.location.assign((await api<{ url: string }>(`/host/ads/${id}/pay`, { body: {} })).url); }
  async function run(work: () => Promise<void>) { setBusy(true); setError(''); try { await work(); } catch (e) { setError(errorText(e)); setBusy(false); } }
  function buy(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const body = Object.fromEntries(new FormData(e.currentTarget));
    void run(async () => pay((await api<{ id: string }>('/host/ads', { body })).id));
  }
  return (
    <section className="grid gap-3">
      <div><h2 className="rise">Quảng cáo</h2><p className="max-w-[65ch] text-mute">Căn được đưa lên đầu kết quả tìm kiếm khi khớp yêu cầu của khách, kèm nhãn Tài trợ. Quảng cáo chạy ngay sau khi thanh toán được xác nhận.</p></div>
      {packages.data && packages.data.length > 0 && open.length > 0 && <form onSubmit={buy} className="panel grid items-end gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <Select label="Căn muốn quảng cáo" name="propertyId" defaultValue={open[0]!.id} options={open.map((h) => ({ value: h.id, label: h.title }))} />
        <Select label="Gói" name="packageId" defaultValue={packages.data[0]!.id} options={packages.data.map((p) => ({ value: p.id, label: `${p.name}, ${money(p.price)}` }))} />
        <button className="btn" disabled={busy}>Mua và thanh toán</button>
      </form>}
      <ErrorNote text={error || packages.error || orders.error} />
      {orders.data?.length === 0 && <p className="text-mute">Bạn chưa mua quảng cáo nào.</p>}
      {orders.data && <Orders orders={orders.data} action={(a) => a.status === 'PENDING' && !expired(a) && <button className="btn-quiet" disabled={busy} onClick={() => run(() => pay(a.id))}>Thanh toán</button>} />}
    </section>
  );
}

function PackageForm({ pack, done }: { pack?: AdPackage; done: () => void }) {
  const [error, setError] = useState('');
  async function save(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api(`/admin/ad-packages${pack ? `/${pack.id}` : ''}`, { method: pack ? 'PUT' : 'POST', body: { name: f.get('name'), days: Number(f.get('days')), price: Number(f.get('price')), active: f.get('active') === 'on' } });
      done();
    } catch (err) { setError(errorText(err)); }
  }
  return (
    <form onSubmit={save} className="grid items-end gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto_auto]">
      <label><span className="label">Tên gói</span><input className="field" name="name" required minLength={3} maxLength={60} defaultValue={pack?.name} /></label>
      <label><span className="label">Số ngày</span><input className="field" type="number" name="days" required min={1} max={365} defaultValue={pack?.days} /></label>
      <label><span className="label">Giá (₫)</span><input className="field" type="number" name="price" required min={10000} step={1000} defaultValue={pack?.price} /></label>
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={pack?.active ?? true} />Đang bán</label>
      <button className="btn">{pack ? 'Lưu gói' : 'Thêm gói'}</button>
      <div className="sm:col-span-full"><ErrorNote text={error} /></div>
    </form>
  );
}
export function AdminAds() {
  const packages = useLoad<AdPackage[]>('/admin/ad-packages');
  const orders = useLoad<AdOrder[]>('/admin/ads');
  const [open, setOpen] = useState('');
  const [error, setError] = useState('');
  const done = () => { setOpen(''); packages.reload(); };
  async function stop(a: AdOrder) {
    if (!(await ask(`Dừng quảng cáo ${a.code} của ${a.host.fullName}? Hệ thống tính tiền hoàn theo số ngày còn lại và ghi sổ, bạn cần tự chuyển khoản cho chủ nhà.`, 'Dừng quảng cáo'))) return;
    try { await api(`/admin/ads/${a.id}/stop`, { body: {} }); setError(''); orders.reload(); } catch (e) { setError(errorText(e)); }
  }
  return (
    <div className="grid gap-8">
      <section className="grid gap-2"><h2>Gói đang có</h2><ErrorNote text={packages.error} />
        {packages.data?.map((p) => <article key={p.id} className="panel grid gap-3 py-3!"><div className="flex items-center justify-between gap-2"><p><b>{p.name}</b><span className="block text-sm text-mute">{p.days} ngày, {money(p.price)}{!p.active && ', ngừng bán'}</span></p><button className="btn-quiet" aria-expanded={open === p.id} onClick={() => setOpen(open === p.id ? '' : p.id)}>Sửa</button></div>{open === p.id && <PackageForm pack={p} done={done} />}</article>)}
        {open === 'new' ? <div className="panel"><PackageForm done={done} /></div> : <button className="btn w-fit" onClick={() => setOpen('new')}>Thêm gói</button>}
        <p className="text-sm text-mute">Đổi giá chỉ áp dụng cho lần mua sau. Mỗi thay đổi được ghi vào nhật ký.</p></section>
      <section className="grid gap-2"><h2>Chủ nhà đã mua</h2><ErrorNote text={error || orders.error} />
        {orders.data?.length === 0 && <p className="text-mute">Chưa có ai mua quảng cáo.</p>}
        {orders.data && <Orders admin orders={orders.data} action={(a) => running(a) && <button className="btn-quiet text-coral-ink" onClick={() => stop(a)}>Dừng</button>} />}</section>
    </div>
  );
}
