import { addDays } from './dates.js';

export interface PriceInfo {
  basePrice: number;
  weekendPrice: number | null;
  cleaningFee: number;
  depositPercent: number;
}

/** Đêm thứ Sáu và thứ Bảy tính giá cuối tuần. */
export const isWeekendNight = (d: Date) => d.getUTCDay() === 5 || d.getUTCDay() === 6;

export function quote(p: PriceInfo, from: Date, nights: number) {
  let subtotal = 0;
  for (let i = 0; i < nights; i++) subtotal += isWeekendNight(addDays(from, i)) ? (p.weekendPrice ?? p.basePrice) : p.basePrice;
  const total = subtotal + p.cleaningFee;
  // Làm tròn lên hàng nghìn, không vượt quá tổng tiền
  const depositAmount = Math.min(total, Math.ceil((total * p.depositPercent) / 100 / 1000) * 1000);
  return { nights, subtotal, cleaningFee: p.cleaningFee, total, depositAmount, nightlyPrice: Math.round(subtotal / nights) };
}
