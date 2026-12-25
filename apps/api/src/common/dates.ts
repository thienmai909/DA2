// Ngày lưu trú là ngày lịch, truyền dưới dạng 'YYYY-MM-DD', không gắn giờ hay múi giờ.
import { BadRequestException } from '@nestjs/common';

const DAY = 86_400_000;

export function parseDate(s: string): Date {
  const d = new Date(`${s}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s) || Number.isNaN(d.getTime()) || formatDate(d) !== s) throw new BadRequestException(`Ngày không hợp lệ: ${s}`);
  return d;
}
export const formatDate = (d: Date) => d.toISOString().slice(0, 10);
export const addDays = (d: Date, n: number) => new Date(d.getTime() + n * DAY);
export const daysBetween = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / DAY);
/** Hôm nay theo giờ Việt Nam. */
export const today = (now = new Date()) => parseDate(new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' }).format(now));

export const MAX_NIGHTS = 60;
export const MAX_ADVANCE_DAYS = 540;

export function parseStay(checkIn: string, checkOut: string) {
  const from = parseDate(checkIn);
  const to = parseDate(checkOut);
  const nights = daysBetween(from, to);
  if (nights < 1) throw new BadRequestException('Ngày trả phòng phải sau ngày nhận phòng');
  if (nights > MAX_NIGHTS) throw new BadRequestException(`Chỉ đặt tối đa ${MAX_NIGHTS} đêm`);
  if (from < today()) throw new BadRequestException('Ngày nhận phòng đã qua');
  if (daysBetween(today(), from) > MAX_ADVANCE_DAYS) throw new BadRequestException('Ngày nhận phòng quá xa');
  return { from, to, nights };
}
