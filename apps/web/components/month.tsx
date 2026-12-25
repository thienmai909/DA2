'use client';
import { todayIso } from '@/lib/format';
import { Select } from './select';

/** Mười hai tháng gần nhất, tháng này đứng đầu. */
export const MONTHS = () => {
  const [y, m] = todayIso().split('-').map(Number) as [number, number];
  return Array.from({ length: 12 }, (_, i) => new Date(Date.UTC(y, m - 1 - i, 1)).toISOString().slice(0, 7)).map((value) => ({ value, label: `Tháng ${Number(value.slice(5))}/${value.slice(0, 4)}` }));
};
export const MonthSelect = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => <Select className="w-48" label="Tháng" options={MONTHS()} value={value} onChange={onChange} />;

/** Dãy con số đầu báo cáo. */
export function Figures({ items }: { items: [string, string, string?][] }) {
  return <dl className="panel grid gap-x-8 gap-y-4 sm:grid-cols-[repeat(auto-fit,minmax(11rem,1fr))]">{items.map(([k, v, hint]) => <div key={k}><dt className="text-sm text-mute">{k}</dt><dd className="font-display text-2xl font-bold">{v}</dd>{hint && <dd className="text-sm text-mute">{hint}</dd>}</div>)}</dl>;
}
