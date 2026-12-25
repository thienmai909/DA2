import { compare } from './operators.js';
import type { Candidate, HardCriterion, SoftCriterion } from './types.js';

export interface Reason {
  text: string;
  source: string;
  /** Điểm phần trăm mà lý do này đóng góp vào tổng điểm */
  points: number;
}
export interface Score {
  /** 0 tới 100, hoặc null khi không có luật mềm nào áp dụng */
  score: number | null;
  reasons: Reason[];
  missing: Reason[];
  /** Tiêu chí chưa chấm được vì căn thiếu dữ liệu, ví dụ căn chưa có đánh giá. Được tính nửa điểm: không coi là đạt, cũng không coi là kém. */
  unknown: Reason[];
}

const NEUTRAL = 0.5;

export const failedCriteria = (c: Candidate, hard: HardCriterion[]) => hard.filter((h) => !compare(c[h.field], h.op, h.value));

/** Mức thỏa mãn từ 0 tới 1. */
export function satisfaction(candidate: Candidate, s: SoftCriterion): number {
  const actual = candidate[s.field];
  if (compare(actual, s.op, s.value)) return 1;
  if (!s.tolerance || typeof actual !== 'number' || typeof s.value !== 'number') return 0;
  const gap = s.op === 'lte' ? actual - s.value : s.op === 'gte' ? s.value - actual : Infinity;
  return Math.max(0, 1 - gap / s.tolerance);
}

/** Điểm = tổng (trọng số × mức thỏa mãn) / tổng trọng số, quy về thang 100. */
export function score(candidate: Candidate, soft: SoftCriterion[]): Score {
  const total = soft.reduce((sum, s) => sum + s.weight, 0);
  if (!(total > 0)) return { score: null, reasons: [], missing: [], unknown: [] };
  let gained = 0;
  const reasons: Reason[] = [];
  const missing: Reason[] = [];
  const unknown: Reason[] = [];
  for (const s of soft) {
    const known = candidate[s.field] !== undefined;
    const part = s.weight * (known ? satisfaction(candidate, s) : NEUTRAL);
    gained += part;
    const points = Math.round(((part > 0 ? part : s.weight) / total) * 100);
    (!known ? unknown : part > 0 ? reasons : missing).push({ text: s.because, source: s.source, points });
  }
  const byPoints = (a: Reason, b: Reason) => b.points - a.points;
  return { score: Math.round((gained / total) * 100), reasons: reasons.sort(byPoints), missing: missing.sort(byPoints), unknown };
}

export interface Ranked<T> extends Score {
  item: T;
  /** Luật cứng mà căn chưa đạt. Chỉ khác rỗng khi phải nới luật vì không căn nào đạt hết. */
  failed: HardCriterion[];
}

/**
 * Lọc và xếp hạng. Lựa chọn của khách (chosen) không bao giờ được nới; luật cứng do hệ suy ra thì nới khi chúng loại hết mọi căn.
 * Hòa điểm thì xét số sao, giá, rồi mã căn, nên cùng đầu vào luôn cho cùng thứ tự dù dữ liệu đọc lên theo thứ tự nào.
 */
export function rank<T extends { id: string; candidate: Candidate }>(items: T[], chosen: HardCriterion[], { hard, soft }: { hard: HardCriterion[]; soft: SoftCriterion[] }): { relaxed: boolean; ranked: Ranked<T>[] } {
  const all = items.filter((i) => failedCriteria(i.candidate, chosen).length === 0).map((item) => ({ item, failed: failedCriteria(item.candidate, hard) }));
  const strict = all.filter((i) => i.failed.length === 0);
  const relaxed = strict.length === 0 && all.length > 0;
  const num = (v: unknown) => (typeof v === 'number' ? v : 0);
  const ranked = (relaxed ? all : strict).map((i) => ({ ...i, ...score(i.item.candidate, soft) })).sort((a, b) =>
    a.failed.length - b.failed.length || (b.score ?? 0) - (a.score ?? 0) || num(b.item.candidate.ratingAvg) - num(a.item.candidate.ratingAvg)
    || num(a.item.candidate.nightlyPrice) - num(b.item.candidate.nightlyPrice) || (a.item.id < b.item.id ? -1 : a.item.id > b.item.id ? 1 : 0));
  return { relaxed, ranked };
}
