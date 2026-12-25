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
}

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
  if (total === 0) return { score: null, reasons: [], missing: [] };
  let gained = 0;
  const reasons: Reason[] = [];
  const missing: Reason[] = [];
  for (const s of soft) {
    const part = s.weight * satisfaction(candidate, s);
    gained += part;
    const points = Math.round(((part > 0 ? part : s.weight) / total) * 100);
    (part > 0 ? reasons : missing).push({ text: s.because, source: s.source, points });
  }
  const byPoints = (a: Reason, b: Reason) => b.points - a.points;
  return { score: Math.round((gained / total) * 100), reasons: reasons.sort(byPoints), missing: missing.sort(byPoints) };
}
