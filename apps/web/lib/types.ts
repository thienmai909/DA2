export type Role = 'GUEST' | 'HOST' | 'ADMIN';
export interface User { id: string; email: string; fullName: string; role: Role }
export interface Amenity { code: string; name: string; group: string }
export interface Media { id?: string; kind: 'IMAGE' | 'PANORAMA' | 'VIDEO'; url: string; caption: string }
export interface Property {
  id: string; hostId: string; title: string; description: string; type: 'HOMESTAY' | 'VILLA'; status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'HIDDEN';
  address: string; city: string; latitude: number; longitude: number; /** Địa điểm có tên trên Google Maps */ mapUrl?: string | null; bedrooms: number; beds: number; bathrooms: number; maxGuests: number; areaM2: number | null;
  basePrice: number; weekendPrice: number | null; cleaningFee: number; depositPercent: number; ratingAvg: number; ratingCount: number;
  amenities: Amenity[]; media: Media[]; host: { id: string; fullName: string };
  /** Điểm nên xem lại, chỉ chủ nhà và quản trị viên nhận được */ issues?: string[];
}
/** source và points chỉ có khi quản trị viên tìm */
export interface Reason { text: string; source?: string; points?: number }
export interface SearchItem extends Omit<Property, 'media' | 'description'> {
  cover: string | null; nightlyPrice: number; total: number | null; distanceKm: number | null; score: number | null; reasons: Reason[]; missing: Reason[]; failed: string[]; /** Căn đang trả tiền quảng cáo */ sponsored: boolean;
}
export interface TraceStep { step: number; rule: string; name: string; matched: string[]; effects: string[] }
/** Một căn trên bản đồ */
export interface Pin extends Pick<Property, 'id' | 'title' | 'type' | 'city' | 'latitude' | 'longitude' | 'maxGuests' | 'bedrooms' | 'ratingAvg' | 'ratingCount'> { cover: string | null; nightlyPrice: number }
export interface SearchResult { /** Chỉ có khi đang xem bản đồ */ pins?: Pin[]; total: number; page: number; pageSize: number; relaxed: boolean; items: SearchItem[]; /** Chỉ trả cho quản trị viên */ inference?: { facts: Record<string, unknown>; trace: TraceStep[] } }
export interface Range { startDate: string; endDate: string }
export type BookingStatus = 'PENDING_DEPOSIT' | 'DEPOSIT_PAID' | 'CONFIRMED' | 'CHECKED_IN' | 'COMPLETED' | 'CANCELLED' | 'EXPIRED' | 'REFUND_PENDING' | 'REFUNDED';
export type BookingAction = 'confirm' | 'cancel' | 'check_in' | 'complete' | 'mark_refunded';
export interface Booking {
  id: string; code: string; checkIn: string; checkOut: string; guests: number; nights: number; subtotal: number; cleaningFee: number; total: number; depositAmount: number; refundAmount: number;
  status: BookingStatus; holdExpiresAt: string; note: string; viewer: Role; actions: BookingAction[];
  property: { id: string; title: string; city: string; address: string; cover: string | null; host: { fullName: string; phone: string | null } };
  guest: { fullName: string; phone: string | null };
  createdAt: string;
  events: { from: BookingStatus | null; to: BookingStatus; reason: string; createdAt: string; by: Role | 'SYSTEM' }[];
  payments: { id: string; kind: 'DEPOSIT' | 'REFUND'; amount: number; status: 'PENDING' | 'SUCCEEDED' | 'FAILED' | 'NEEDS_REFUND'; createdAt: string; settledAt: string | null; /** Hai mục dưới chỉ quản trị viên nhận được */ provider?: string; gatewayRef?: string | null }[];
  /** Số tiền được hoàn nếu hủy ngay lúc này */ cancelRefund?: number;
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
export interface Criterion { key: string; label: string; section: string; kind: 'number' | 'select' | 'multi'; min?: number; max?: number; step?: number; options?: Option[]; /** Chỉ có nghĩa khi đã chọn nơi để tính khoảng cách */ needsCenter?: boolean }
export interface Catalogue { criteria: Criterion[]; places: { key: string; label: string; latitude: number; longitude: number }[]; sorts: Option[] }

export interface AdminHome { id: string; title: string; city: string; address: string; type: Property['type']; status: Property['status']; isSample: boolean; maxGuests: number; bedrooms: number; basePrice: number; weekendPrice: number | null; ratingAvg: number; ratingCount: number; hostId: string; hostName: string; hostEmail: string; cover: string | null; images: number; amenities: number; /** Số đơn đặt và đơn quảng cáo. Khác 0 thì chỉ ẩn được, không xóa được */ bookings: number; ads: number; issues: string[] }
export interface BulkResult { found: number; done: number; kept: { id: string; title: string; status: Property['status']; bookings: number; ads: number }[] }
export interface HomeList { total: number; page: number; pageSize: number; counts: Record<'all' | Property['status'], number>; cities: string[]; sample: { total: number; visible: number }; real: number; items: AdminHome[] }
export interface HostRow { id: string; fullName: string; email: string; phone: string | null; active: boolean; createdAt: string; homes: number }
export interface AmenityRow extends Amenity { homes: number; rules: string[] }
export interface Limit { label: string; min: number; max: number }
export interface HomeForm { limits: Record<string, Limit>; amenities: Amenity[]; cities: string[] }
export interface Overview { pending: number; visible: number; homes: number; sample: { total: number; visible: number }; hosts: number; issues: number; refunds: number; refundAmount: number; extra: number; confirm: number; unsettled: number; commission: number; rules: { on: number; warnings: number; failed: number } }
export interface RuleHealth {
  rules: { on: number; off: number }; homes: number; warnings: { rule: string; level: 'error' | 'warn'; text: string }[];
  scenarios: { code: string; name: string; ok: boolean; problems: string[]; fired: string[]; real: { total: number; relaxed: boolean; top: { id: string; title: string; score: number }[] } }[];
  unowned: (Amenity & { rules: string[] })[];
}
export type RowAction = 'create' | 'update' | 'same' | 'skip' | 'error';
export interface ImportPlan { digest: string; ignored: string[]; totals: Record<RowAction, number>; rows: { line: number; action: RowAction; title: string; city: string; host: string; problems: string[]; warnings: string[]; changes: { label: string; from: string; to: string }[] }[] }
export interface RuleCondition { fact: string; op: string; value?: unknown }
export interface RuleAction { type: 'assert' | 'require' | 'prefer'; fact?: string; field?: string; op?: string; value?: unknown; weight?: number; because?: string }
export interface Rule { id: string; code: string; name: string; kind: 'INFER' | 'HARD' | 'SOFT'; salience: number; conditions: { all?: RuleCondition[]; any?: RuleCondition[] }; actions: RuleAction[]; enabled: boolean; missingFacts: string[] }
export interface RuleVocabulary { inputFacts: string[]; fields: Record<string, string>; operators: string[]; labels: Record<string, string>; values: Record<string, string> }
