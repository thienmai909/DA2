import Link from 'next/link';
import { BookingDetail } from '@/components/booking-detail';

export default function Page() { return <><p className="mb-3"><Link className="inline-flex min-h-11 items-center font-medium text-sea underline-offset-4 hover:underline" href="/admin/bookings">Về danh sách đơn</Link></p><BookingDetail /></>; }
