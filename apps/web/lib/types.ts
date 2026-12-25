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
  cover: string | null; nightlyPrice: number; total: number | null; distanceKm: number | null; score: number | null; reasons: Reason[]; missing: Reason[]; failed: string[];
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
}
export interface Option { value: string; label: string }
export interface Criterion { key: string; label: string; section: string; kind: 'number' | 'select' | 'multi'; min?: number; max?: number; step?: number; options?: Option[] }
export interface Catalogue { criteria: Criterion[]; places: { key: string; label: string; latitude: number; longitude: number }[]; sorts: Option[] }
