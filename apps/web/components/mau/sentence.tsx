'use client';
import type { Filters } from './shared';
import { lower } from './shared';

/** Câu tìm kiếm: mỗi chỗ trống là một tiêu chí, đổi là kết quả đổi theo. */
export function Sentence({ f, className }: { f: Filters; className: string }) {
  const pick = (key: string, label: string, empty: string) => (
    <select className="tn-blank" aria-label={label} value={f.get(key)} onChange={(e) => f.set(key, e.target.value)}>
      <option value="">{empty}</option>
      {f.catalogue?.criteria.find((c) => c.key === key)?.options?.map((o) => <option key={o.value} value={o.value}>{key === 'city' ? o.label : lower(o.label)}</option>)}
    </select>
  );
  return (
    <p className={className}>
      Chúng tôi có {' '}
      <select className="tn-blank" aria-label="Tổng số khách" value={f.get('guests')} onChange={(e) => f.set('guests', e.target.value)}><option value="">vài</option>{Array.from({ length: 20 }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</select>
      {' '}người, đi cùng <span className="whitespace-nowrap">{pick('groupType', 'Đi cùng ai', 'nhau')},</span> muốn {pick('purpose', 'Mục đích', 'nghỉ ngơi')} ở <span className="whitespace-nowrap">{pick('city', 'Thành phố', 'bất cứ đâu')}.</span>
    </p>
  );
}
