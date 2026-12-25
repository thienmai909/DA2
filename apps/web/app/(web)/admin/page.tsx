'use client';
import Link from 'next/link';
import { AdminHead } from '@/components/admin-shell';
import { Figures } from '@/components/month';
import { ErrorNote, Loading } from '@/components/ui';
import { money } from '@/lib/format';
import type { Overview } from '@/lib/types';
import { useLoad } from '@/lib/use-load';

/** Việc cần làm đứng trước, con số đứng sau. Việc nào không có thì không hiện. */
export default function Page() {
  const { data: o, error } = useLoad<Overview>('/admin/overview', true);
  const rules = o ? o.rules.warnings + o.rules.failed : 0;
  const todo: [number, string, string, string, string][] = o ? [
    [o.refunds, 'đơn chờ hoàn tiền', `Tổng ${money(o.refundAmount)}. Chuyển khoản cho khách rồi đánh dấu đã hoàn.`, '/admin/bookings?status=REFUND_PENDING', 'Xem đơn'],
    [o.extra, 'khoản khách trả thừa', 'Khách thanh toán hai lần cho cùng một đơn, cần hoàn lại.', '/admin/ledger', 'Xem dòng tiền'],
    [o.pending, 'căn chờ duyệt', 'Xem ảnh, địa chỉ và giá trước khi cho khách thấy.', '/admin/homes?status=PENDING', 'Duyệt căn'],
    [rules, 'điểm cần xem ở hệ chuyên gia', 'Có luật hoặc tình huống chuẩn không cho kết quả như mong đợi.', '/admin/rules', 'Kiểm tra'],
    [o.unsettled, 'đơn chưa đối soát hoa hồng', `Hoa hồng ${money(o.commission)}. Đối soát theo từng tháng với chủ nhà.`, '/admin/commission', 'Đối soát'],
    [o.issues, 'căn nên bổ sung thông tin', 'Thiếu ảnh, thiếu tiện ích hoặc số liệu chưa hợp lý, nên khó được gợi ý.', '/admin/homes?status=APPROVED&issue=1', 'Xem căn'],
  ].filter(([n]) => (n as number) > 0) as [number, string, string, string, string][] : [];
  return (
    <>
      <AdminHead title="Tổng quan"><Link className="btn-quiet" href="/admin/import">Nhập từ Excel</Link><Link className="btn" href="/admin/homes/new">Thêm căn</Link></AdminHead>
      <ErrorNote text={error} />
      {!o ? !error && <Loading /> : <div className="grid gap-8">
        <section><h2 className="mb-3 text-xl!">Việc cần làm</h2>
          {!todo.length ? <p className="rounded-3xl bg-pale p-5">Không có việc nào đang chờ. Mọi thứ đều ổn.</p>
            : <ul className="rounded-[20px] bg-card shadow-low">{todo.map(([n, what, text, href, act]) => <li key={what} className="flex flex-wrap items-center gap-x-5 gap-y-3 border-line px-4 py-4 not-first:border-t sm:px-5"><b className="min-w-12 font-display text-3xl leading-none">{n}</b><p className="min-w-0 flex-1 basis-56"><b className="block">{what[0]!.toUpperCase() + what.slice(1)}</b><span className="text-mute">{text}</span></p><Link className="btn-quiet" href={href}>{act}</Link></li>)}</ul>}
        </section>
        <section><h2 className="mb-3 text-xl!">Trên web lúc này</h2><Figures items={[['Căn đang hiển thị', String(o.visible), o.sample.visible ? `trong đó ${o.sample.visible} căn mẫu` : `trên tổng ${o.homes} căn`], ['Chủ nhà', String(o.hosts)], ['Đơn chờ chủ nhà xác nhận', String(o.confirm)], ['Luật đang bật', String(o.rules.on), rules ? 'có điểm cần xem lại' : 'mọi kiểm tra đều đạt']]} /></section>
        {o.sample.visible > 0 && <section className="rounded-3xl bg-foam p-5"><h2 className="text-xl!">Bắt đầu với dữ liệu thật</h2><ol className="mt-2 grid list-decimal gap-1.5 pl-5"><li><Link className="text-sea underline underline-offset-4" href="/admin/hosts">Thêm tài khoản chủ nhà</Link></li><li><Link className="text-sea underline underline-offset-4" href="/admin/homes/new">Thêm từng căn</Link> hoặc <Link className="text-sea underline underline-offset-4" href="/admin/import">nhập cả danh sách từ Excel</Link></li><li><Link className="text-sea underline underline-offset-4" href="/admin/rules">Kiểm tra hệ chuyên gia</Link> trên các căn vừa thêm</li><li><Link className="text-sea underline underline-offset-4" href="/admin/homes?sample=1">Ẩn căn mẫu</Link> để khách chỉ thấy căn thật</li></ol></section>}
      </div>}
    </>
  );
}
