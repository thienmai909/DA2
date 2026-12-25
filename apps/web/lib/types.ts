export type Role = 'GUEST' | 'HOST' | 'ADMIN';
export interface User { id: string; email: string; fullName: string; role: Role }
export interface Amenity { code: string; name: string; group: string }
export interface Media { id?: string; kind: 'IMAGE' | 'PANORAMA' | 'VIDEO'; url: string; caption: string }
export interface Property {
  id: string; hostId: string; title: string; description: string; type: 'HOMESTAY' | 'VILLA'; status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'HIDDEN';
  address: string; city: string; latitude: number; longitude: number; bedrooms: number; beds: number; bathrooms: number; maxGuests: number; areaM2: number;
  basePrice: number; weekendPrice: number | null; cleaningFee: number; depositPercent: number; ratingAvg: number; ratingCount: number;
  amenities: Amenity[]; media: Media[]; host: { id: string; fullName: string };
}
/** source và points chỉ có khi quản trị viên tìm */
export interface Reason { text: string; source?: string; points?: number }
export interface SearchItem extends Omit<Property, 'media' | 'description'> {
  cover: string | null; nightlyPrice: number; total: number | null; distanceKm: number | null; score: number | null; reasons: Reason[]; missing: Reason[]; failed: string[]; /** Căn đang trả tiền quảng cáo */ sponsored: boolean;
}
export interface TraceStep { step: number; rule: string; name: string; matched: string[]; effects: string[] }
export interface SearchResult { total: number; page: number; pageSize: number; relaxed: boolean; items: SearchItem[]; /** Chỉ trả cho quản trị viên */ inference?: { facts: Record<string, unknown>; trace: TraceStep[] } }
export interface Range { startDate: string; endDate: string }
export type BookingStatus = 'PENDING_DEPOSIT' | 'DEPOSIT_PAID' | 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED' | 'REFUND_PENDING' | 'REFUNDED';
export type BookingAction = 'confirm' | 'cancel' | 'check_in' | 'complete' | 'mark_refunded';
export interface Booking {
  id: string; code: string; checkIn: string; checkOut: string; guests: number; nights: number; subtotal: number; cleaningFee: number; total: number; depositAmount: number; refundAmount: number;
  status: BookingStatus; holdExpiresAt: string; note: string; viewer: Role; actions: BookingAction[];
  property: { id: string; title: string; city: string; address: string; host: { fullName: string; phone: string | null } };
  guest: { fullName: string; phone: string | null };
  events: { from: BookingStatus | null; to: BookingStatus; reason: string; createdAt: string }[];
  payments: { id: string; kind: 'DEPOSIT' | 'REFUND'; amount: number; status: string; createdAt: string }[];
  review: { rating: number; comment: string } | null;
  /** Chỉ chủ nhà và quản trị viên nhận được */
  commission?: { percent: number; amount: number; net: number; estimated: boolean; settled: boolean };
}
export interface EarningTotals { bookings: number; revenue: number; commission: number; kept: number; payable: number; unsettled: number; unsettledPayable: number }
export interface Earnings {
  month: string; percent: number; totals: EarningTotals;
  lines: { id: string; code: string; title: string; status: BookingStatus; earnedAt: string; percent: number; revenue: number; commission: number; payable: number; settlementId: string | null; settledAt: string | null }[];
}
export interface CommissionReport { month: string; defaultPercent: number; totals: EarningTotals; hosts: { id: string; fullName: string; email: string; customPercent: number | null; percent: number; totals: EarningTotals; lines: Earnings['lines'] }[] }
export interface AdPackage { id: string; name: string; days: number; price: number; active: boolean }
export interface AdOrder { id: string; code: string; name: string; days: number; price: number; status: 'PENDING' | 'ACTIVE' | 'STOPPED'; expiresAt: string; startAt: string | null; endAt: string | null; refundAmount: number; property: { id: string; title: string }; host: { fullName: string } }
export interface Ledger { month: string; totals: { deposits: number; ads: number; refunds: number; net: number }; rows: { id: string; kind: 'DEPOSIT' | 'AD' | 'REFUND'; amount: number; provider: string; gatewayRef: string | null; settledAt: string; bookingId: string | null; code: string; needsRefund: boolean; extra: boolean }[] }
export interface LogEntry { id: string; action: string; target: string; detail: Record<string, unknown>; createdAt: string; actor: { fullName: string } }
export interface Option { value: string; label: string; /** Nơi đến có thêm số căn và ảnh */ count?: number; cover?: string | null }
export interface Criterion { key: string; label: string; section: string; kind: 'number' | 'select' | 'multi'; min?: number; max?: number; step?: number; options?: Option[] }
export interface Catalogue { criteria: Criterion[]; places: { key: string; label: string; latitude: number; longitude: number }[]; sorts: Option[] }
