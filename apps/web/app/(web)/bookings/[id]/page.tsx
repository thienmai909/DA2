import { BookingDetail } from '@/components/booking-detail';
import { Require } from '@/components/session';

export default function Page() { return <Require><div className="mx-auto w-full max-w-6xl pt-8"><BookingDetail /></div></Require>; }
