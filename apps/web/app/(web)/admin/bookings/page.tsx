'use client';
import { useSearchParams } from 'next/navigation';
import { Suspense } from 'react';
import { AdminHead } from '@/components/admin-shell';
import { BookingTable } from '@/components/booking-list';

function Bookings() { return <><AdminHead title="Đơn đặt phòng" text="Mọi đơn trên web. Bấm mã đơn để xem chi tiết và xử lý." /><BookingTable start={useSearchParams().get('status') ?? undefined} /></>; }
export default function Page() { return <Suspense><Bookings /></Suspense>; }
