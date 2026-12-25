import Link from 'next/link';
import { BookingDetail } from '@/components/booking-detail';
import { Require } from '@/components/session';

export default function Page() { return <Require role="HOST"><div className="mx-auto w-full max-w-6xl pt-6"><p className="mb-4"><Link className="inline-flex min-h-11 items-center font-medium text-sea underline-offset-4 hover:underline" href="/host">Về trang cho thuê</Link></p><BookingDetail /></div></Require>; }
