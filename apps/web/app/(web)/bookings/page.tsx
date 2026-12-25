'use client';
import Link from 'next/link';
import { BookingList } from '@/components/booking-list';
import { Require } from '@/components/session';
export default function Page() { return <Require><h1 className="mt-8 mb-5">Đơn của tôi</h1><BookingList path="/bookings" empty="Bạn chưa có đơn nào. Tìm một căn, chọn ngày rồi đặt cọc để giữ chỗ."><Link className="btn" href="/tim">Tìm nhà</Link></BookingList></Require>; }
