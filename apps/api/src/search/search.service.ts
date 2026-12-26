import { BadRequestException, Injectable } from '@nestjs/common';
import { addDays, parseStay } from '../common/dates.js';
import { isWeekendNight, quote } from '../common/pricing.js';
import { PrismaService } from '../common/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { infer } from '../knowledge/engine.js';
import { rank } from '../knowledge/scoring.js';
import type { Candidate, Rule } from '../knowledge/types.js';
import { validateRule } from '../knowledge/validate.js';
import { activeOverlap, propertyInclude, toView } from '../properties/properties.service.js';
import { CRITERIA, parseCriteria, PLACES, SORTS } from './criteria.js';
import { boundingBox, distanceKm, type Point } from './geo.js';
import { prefilter } from './prefilter.js';
import type { NeedsDto, SearchDto } from './search.dto.js';

const PAGE_SIZE = 12;
const MAX_ADS = 2;
const MAX_PINS = 500;
export const rankFields = {
  id: true, type: true, city: true, latitude: true, longitude: true, bedrooms: true, beds: true, bathrooms: true, maxGuests: true, areaM2: true,
  basePrice: true, weekendPrice: true, cleaningFee: true, depositPercent: true, ratingAvg: true, ratingCount: true, amenities: { select: { amenityCode: true } },
} satisfies Prisma.PropertySelect;

type RankRow = Prisma.PropertyGetPayload<{ select: typeof rankFields }>;

/** Căn nhà dưới góc nhìn của hệ luật. Không có ngày ở thì dùng giá ngày thường. */
export function candidateOf(row: Omit<RankRow, 'id'>, { nightlyPrice = row.basePrice, guests, distance }: { nightlyPrice?: number; guests?: number; distance?: number } = {}): Candidate {
  return {
    type: row.type, city: row.city, bedrooms: row.bedrooms, beds: row.beds, bathrooms: row.bathrooms, maxGuests: row.maxGuests,
    // Chưa rõ diện tích thì để trống: luật ưu tiên tính nửa điểm, bộ lọc diện tích thì không nhận
    ...(row.areaM2 !== null && { areaM2: row.areaM2 }),
    amenities: row.amenities.map((a) => a.amenityCode),
    nightlyPrice,
    ...(guests !== undefined && { pricePerGuest: Math.round(nightlyPrice / guests) }),
    ...(distance !== undefined && { distanceKm: distance }),
    // Căn chưa có đánh giá thì để trống, không tính là 0 sao
    ...(row.ratingCount > 0 && { ratingAvg: row.ratingAvg }),
    ratingCount: row.ratingCount,
  };
}

@Injectable()
export class SearchService {
  constructor(private db: PrismaService) {}

  async activeRules(): Promise<Rule[]> {
    // Luật đã được kiểm tra khi lưu. Kiểm tra lại để một luật bị sửa hỏng thẳng trong CSDL không làm sập tìm kiếm.
    return ((await this.db.rule.findMany({ where: { enabled: true } })) as unknown as Rule[]).filter((r) => validateRule(r).length === 0);
  }

  /** Mọi thứ giao diện cần để tự dựng biểu mẫu tìm kiếm. */
  async catalogue() {
    const [cities, covers, amenities] = await Promise.all([
      this.db.property.groupBy({ by: ['city'], where: { status: 'APPROVED' }, _count: true, orderBy: { city: 'asc' } }),
      // Mỗi nơi lấy ảnh đầu của căn được đánh giá cao nhất
      this.db.$queryRaw<{ city: string; url: string }[]>`SELECT DISTINCT ON (p."city") p."city", m."url" FROM "Property" p JOIN "Media" m ON m."propertyId" = p."id" AND m."kind" = 'IMAGE' WHERE p."status" = 'APPROVED' ORDER BY p."city", p."ratingAvg" DESC, p."ratingCount" DESC, p."id", m."sort"`,
      this.db.amenity.findMany({ orderBy: [{ group: 'asc' }, { name: 'asc' }] }),
    ]);
    const cover = new Map(covers.map((c) => [c.city, c.url]));
    const lists = { cities: cities.map(({ city, _count: count }) => ({ value: city, label: city, count, cover: cover.get(city) ?? null })), amenities: amenities.map((a) => ({ value: a.code, label: a.name })) };
    return {
      criteria: CRITERIA.map(({ filter: _, ...c }) => (c.kind !== 'number' && typeof c.options === 'string' ? { ...c, options: lists[c.options] } : c)),
      places: PLACES,
      sorts: Object.entries(SORTS).map(([value, label]) => ({ value, label })),
    };
  }

  /** Chuẩn hóa nhu cầu của khách thành sự kiện ban đầu và tiêu chí khách tự chọn. */
  prepare(dto: NeedsDto) {
    if (!!dto.checkIn !== !!dto.checkOut) throw new BadRequestException('Cần chọn cả ngày nhận và ngày trả phòng');
    if ((dto.latitude === undefined) !== (dto.longitude === undefined)) throw new BadRequestException('Tọa độ không đầy đủ');
    const stay = dto.checkIn && dto.checkOut ? parseStay(dto.checkIn, dto.checkOut) : null;
    const center: Point | null = dto.latitude !== undefined && dto.longitude !== undefined ? { latitude: dto.latitude, longitude: dto.longitude } : null;

    const { facts, chosen, errors } = parseCriteria(dto.criteria ?? {}, center !== null);
    if (errors.length) throw new BadRequestException(errors);
    if (stay) {
      facts.nights = stay.nights;
      facts.month = stay.from.getUTCMonth() + 1;
      facts.includesWeekend = Array.from({ length: stay.nights }, (_, i) => addDays(stay.from, i)).some(isWeekendNight);
    }
    return { facts, chosen, stay, center };
  }

  /** Tối đa hai căn đang quảng cáo trong số các căn đã khớp yêu cầu. Nhiều hơn hai thì mỗi giờ xoay lượt một lần. */
  private async sponsored(ids: string[]) {
    const now = new Date();
    const rows = await this.db.adOrder.findMany({ where: { propertyId: { in: ids }, status: 'ACTIVE', startAt: { lte: now }, endAt: { gt: now } }, distinct: ['propertyId'], orderBy: { propertyId: 'asc' }, select: { propertyId: true } });
    const from = rows.length > MAX_ADS ? (Math.floor(now.getTime() / 3_600_000) * MAX_ADS) % rows.length : 0;
    return new Set([...rows.slice(from), ...rows.slice(0, from)].slice(0, MAX_ADS).map((r) => r.propertyId));
  }

  /** Thông tin gọn của các căn để ghim lên bản đồ, giữ thứ tự đã xếp hạng */
  private async pins(list: { id: string; nightlyPrice: number }[]) {
    const rows = await this.db.property.findMany({
      where: { id: { in: list.map((x) => x.id) } },
      select: { id: true, title: true, type: true, city: true, latitude: true, longitude: true, maxGuests: true, bedrooms: true, ratingAvg: true, ratingCount: true, media: { where: { kind: 'IMAGE' }, orderBy: { sort: 'asc' }, take: 1, select: { url: true } } },
    });
    const by = new Map(rows.map((r) => [r.id, r]));
    return list.flatMap(({ id, nightlyPrice }) => { const r = by.get(id); if (!r) return []; const { media, ...home } = r; return [{ ...home, cover: media[0]?.url ?? null, nightlyPrice }]; });
  }

  /** explain: kèm mã luật, điểm và vết suy diễn. Chỉ dành cho quản trị viên; khách chỉ nhận lý do bằng lời. */
  async search(dto: SearchDto, explain = false) {
    const { facts, chosen, stay, center } = this.prepare(dto);
    const { sort = 'match', page = 1 } = dto;
    if (sort === 'distance' && !center) throw new BadRequestException('Cần chọn điểm trung tâm để xếp theo khoảng cách');
    const inference = infer(await this.activeRules(), facts);

    // Bước 1: CSDL loại nhanh những căn chắc chắn không đạt lựa chọn của khách
    const radius = facts.radiusKm;
    const where: Prisma.PropertyWhereInput = {
      status: 'APPROVED',
      AND: prefilter(chosen),
      ...(center && typeof radius === 'number' && boundingBox(center, radius)),
      ...(stay && { occupancies: { none: activeOverlap(stay.from, stay.to) } }),
    };
    const rows = await this.db.property.findMany({ where, select: rankFields });

    // Bước 2: tính các giá trị phụ thuộc yêu cầu
    const items = rows.map((row) => {
      const price = stay ? quote(row, stay.from, stay.nights) : null;
      const nightlyPrice = price?.nightlyPrice ?? row.basePrice;
      const distance = center ? Math.round(distanceKm(center, row) * 10) / 10 : undefined;
      const candidate = candidateOf(row, { nightlyPrice, guests: typeof facts.guests === 'number' ? facts.guests : undefined, distance });
      return { id: row.id, candidate, nightlyPrice, ratingAvg: row.ratingAvg, total: price?.total ?? null, distance: distance ?? null };
    });

    // Bước 3 và 4: áp lựa chọn của khách, luật cứng, rồi chấm điểm bằng luật mềm. Xem knowledge/scoring.ts
    const { ranked, relaxed } = rank(items, chosen, inference);
    // sort giữ nguyên thứ tự phù hợp khi hai căn bằng nhau
    if (sort === 'price') ranked.sort((a, b) => a.item.nightlyPrice - b.item.nightlyPrice);
    if (sort === 'distance') ranked.sort((a, b) => (a.item.distance ?? 0) - (b.item.distance ?? 0));
    if (sort === 'rating') ranked.sort((a, b) => b.item.ratingAvg - a.item.ratingAvg);

    const ads = dto.ads === false ? new Set<string>() : await this.sponsored(ranked.filter((c) => c.failed.length === 0).map((c) => c.item.id));
    // Căn tài trợ được đưa lên đầu và gắn nhãn, điểm phù hợp giữ nguyên
    const shown = [...ranked.filter((c) => ads.has(c.item.id)), ...ranked.filter((c) => !ads.has(c.item.id))].slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    // Chỉ đọc ảnh và mô tả của những căn hiện trên trang này
    const details = new Map((await this.db.property.findMany({ where: { id: { in: shown.map((c) => c.item.id) } }, include: propertyInclude })).map((p) => [p.id, p]));
    const say = <T extends { text: string }>(r: T): T | { text: string } => (explain ? r : { text: r.text });
    return {
      total: ranked.length,
      page,
      pageSize: PAGE_SIZE,
      relaxed,
      ...(dto.map && { pins: await this.pins(ranked.slice(0, MAX_PINS).map((c) => c.item)) }),
      ...(explain && { inference: { facts: inference.facts, trace: inference.trace, hard: [...chosen, ...inference.hard], soft: inference.soft } }),
      items: shown.flatMap(({ item, score, reasons, missing, unknown, failed }) => {
        const row = details.get(item.id);
        if (!row) return [];
        const { description: _, media, isSample: _s, ...view } = toView(row);
        return [{
          ...view, sponsored: ads.has(row.id), cover: media.find((m) => m.kind === 'IMAGE')?.url ?? null, nightlyPrice: item.nightlyPrice, total: item.total, distanceKm: item.distance,
          score, reasons: reasons.map(say), missing: missing.map(say), ...(explain && { unknown }), failed: failed.map((f) => f.because),
        }];
      }),
    };
  }
}
