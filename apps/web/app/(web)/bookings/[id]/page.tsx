import { BookingDetail } from '@/components/booking-detail';
import { Require } from '@/components/session';

export default function Page() { return <Require><div className="pt-8"><BookingDetail /></div></Require>; }
