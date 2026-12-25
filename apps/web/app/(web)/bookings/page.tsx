'use client';
import { BookingList } from '@/components/booking-list';
import { Require } from '@/components/session';
export default function Page() { return <Require><h1 className="mt-8 mb-5">Đơn của tôi</h1><BookingList path="/bookings" empty="Bạn chưa có đơn nào. Hãy tìm một căn và chọn ngày để đặt." /></Require>; }
