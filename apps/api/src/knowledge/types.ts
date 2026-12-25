// Kiểu dữ liệu của hệ cơ sở tri thức. Thư mục này không phụ thuộc NestJS hay CSDL.

export type FactValue = string | number | boolean | string[];
export type Facts = Record<string, FactValue>;

export const OPERATORS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte', 'in', 'includes', 'includesAny', 'exists', 'notExists'] as const;
export type Operator = (typeof OPERATORS)[number];

export interface Condition {
  fact: string;
  op: Operator;
  value?: FactValue;
}
/** Vế IF: mọi điều kiện trong `all` đúng và (nếu có) ít nhất một điều kiện trong `any` đúng. */
export interface ConditionGroup {
  all?: Condition[];
  any?: Condition[];
}

/** Giá trị tính từ một sự kiện, ví dụ số phòng ngủ = ceil(số khách / 2). */
export interface Expression {
  fact: string;
  multiply?: number;
  divide?: number;
  plus?: number;
  round?: 'ceil' | 'floor';
}
export type ValueOrExpression = FactValue | Expression;

/** Tiêu chí áp lên một căn. */
export interface Criterion {
  field: PropertyField;
  op: Operator;
  value: FactValue;
}

export type Action =
  | { type: 'assert'; fact: string; value: ValueOrExpression }
  | { type: 'require'; field: PropertyField; op: Operator; value: ValueOrExpression; because: string }
  | { type: 'prefer'; field: PropertyField; op: Operator; value: ValueOrExpression; weight: number; tolerance?: number; because: string };

export type RuleKind = 'INFER' | 'HARD' | 'SOFT';

export interface Rule {
  code: string;
  name: string;
  kind: RuleKind;
  salience: number;
  conditions: ConditionGroup;
  actions: Action[];
}

export interface HardCriterion extends Criterion {
  because: string;
  /** Mã luật sinh ra tiêu chí, hoặc 'USER' nếu khách tự chọn trên bộ lọc. */
  source: string;
}
export interface SoftCriterion extends HardCriterion {
  weight: number;
  /** Sai lệch vẫn được cộng một phần điểm, giảm tuyến tính. Chỉ dùng với gte và lte. */
  tolerance?: number;
}

export interface TraceStep {
  step: number;
  rule: string;
  name: string;
  matched: string[];
  effects: string[];
}

export interface Inference {
  facts: Facts;
  hard: HardCriterion[];
  soft: SoftCriterion[];
  trace: TraceStep[];
}

export const PROPERTY_FIELDS = {
  type: 'text',
  city: 'text',
  bedrooms: 'number',
  beds: 'number',
  bathrooms: 'number',
  maxGuests: 'number',
  areaM2: 'number',
  nightlyPrice: 'number',
  pricePerGuest: 'number',
  distanceKm: 'number',
  ratingAvg: 'number',
  ratingCount: 'number',
  amenities: 'list',
} as const;
export type PropertyField = keyof typeof PROPERTY_FIELDS;

/** Căn nhà dưới góc nhìn của hệ luật. */
export type Candidate = { [K in PropertyField]?: FactValue };

/** Sự kiện đầu vào lấy từ biểu mẫu tìm kiếm. Các sự kiện khác do luật suy ra. */
export const INPUT_FACTS = {
  groupType: 'text',
  purpose: 'text',
  guests: 'number',
  children: 'number',
  elderly: 'number',
  nights: 'number',
  month: 'number',
  includesWeekend: 'boolean',
  city: 'text',
  minPrice: 'number',
  maxPrice: 'number',
  minBedrooms: 'number',
  radiusKm: 'number',
  propertyType: 'text',
  amenities: 'list',
} as const;
