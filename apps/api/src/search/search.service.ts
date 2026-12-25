import { BadRequestException, Injectable } from '@nestjs/common';
import { addDays, parseStay } from '../common/dates.js';
import { isWeekendNight, quote } from '../common/pricing.js';
import { PrismaService } from '../common/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { infer } from '../knowledge/engine.js';
import { failedCriteria, score } from '../knowledge/scoring.js';
import type { Candidate, Rule } from '../knowledge/types.js';
import { activeOverlap, propertyInclude, toView } from '../properties/properties.service.js';
import { CRITERIA, parseCriteria, PLACES, SORTS } from './criteria.js';
import { boundingBox, distanceKm, type Point } from './geo.js';
import { prefilter } from './prefilter.js';
import type { NeedsDto, SearchDto } from './search.dto.js';

const PAGE_SIZE = 12;
const MAX_ADS = 2;

@Injectable()
export class SearchService {
  constructor(private db: PrismaService) {}

  async activeRules(): Promise<Rule[]> {
    // Luật đã được validateRule kiểm tra khi lưu nên có thể ép kiểu JSON
    return (await this.db.rule.findMany({ where: { enabled: true } })) as unknown as Rule[];
  }

  /** Mọi thứ giao diện cần để tự dựng biểu mẫu tìm kiếm. */
  async catalogue() {
    const [cities, amenities] = await Promise.all([
      this.db.property.findMany({ where: { status: 'APPROVED' }, distinct: ['city'], select: { city: true }, orderBy: { city: 'asc' } }),
      this.db.amenity.findMany({ orderBy: [{ group: 'asc' }, { name: 'asc' }] }),
    ]);
    const lists = { cities: cities.map(({ city }) => ({ value: city, label: city })), amenities: amenities.map((a) => ({ value: a.code, label: a.name })) };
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
    const rows = await this.db.property.findMany({ where, include: propertyInclude });

    // Bước 2: tính các giá trị phụ thuộc yêu cầu rồi áp tiêu chí khách chọn
    const candidates = rows.map((row) => {
      const price = stay ? quote(row, stay.from, stay.nights) : null;
      const nightlyPrice = price?.nightlyPrice ?? row.basePrice;
      const distance = center ? Math.round(distanceKm(center, row) * 10) / 10 : undefined;
      const candidate: Candidate = {
        type: row.type, city: row.city, bedrooms: row.bedrooms, beds: row.beds, bathrooms: row.bathrooms, maxGuests: row.maxGuests, areaM2: row.areaM2,
        amenities: row.amenities.map((a) => a.amenityCode),
        nightlyPrice,
        ...(typeof facts.guests === 'number' && { pricePerGuest: Math.round(nightlyPrice / facts.guests) }),
        ...(distance !== undefined && { distanceKm: distance }),
        // Căn chưa có đánh giá thì để trống, không tính là 0 sao
        ...(row.ratingCount > 0 && { ratingAvg: row.ratingAvg }),
        ratingCount: row.ratingCount,
      };
      return { row, candidate, nightlyPrice, total: price?.total ?? null, distance: distance ?? null };
    }).filter((c) => failedCriteria(c.candidate, chosen).length === 0);

    // Bước 3: luật cứng do hệ suy ra. Nếu loại hết thì nới các luật này, nhưng không bao giờ nới lựa chọn của khách.
    const evaluated = candidates.map((c) => ({ ...c, failed: failedCriteria(c.candidate, inference.hard) }));
    const strict = evaluated.filter((c) => c.failed.length === 0);
    const relaxed = strict.length === 0 && evaluated.length > 0;

    // Bước 4: chấm điểm bằng luật mềm và xếp hạng
    const ranked = (relaxed ? evaluated : strict).map((c) => ({ ...c, ...score(c.candidate, inference.soft) }));
    const byScore = (a: (typeof ranked)[number], b: (typeof ranked)[number]) =>
      a.failed.length - b.failed.length || (b.score ?? 0) - (a.score ?? 0) || b.row.ratingAvg - a.row.ratingAvg || a.nightlyPrice - b.nightlyPrice || (a.row.id < b.row.id ? -1 : 1);
    ranked.sort((a, b) => {
      if (sort === 'price') return a.nightlyPrice - b.nightlyPrice || byScore(a, b);
      if (sort === 'distance') return (a.distance ?? 0) - (b.distance ?? 0) || byScore(a, b);
      if (sort === 'rating') return b.row.ratingAvg - a.row.ratingAvg || byScore(a, b);
      return byScore(a, b);
    });

    const ads = dto.ads === false ? new Set<string>() : await this.sponsored(ranked.filter((c) => c.failed.length === 0).map((c) => c.row.id));
    // Căn tài trợ được đưa lên đầu và gắn nhãn, điểm phù hợp giữ nguyên
    const shown = [...ranked.filter((c) => ads.has(c.row.id)), ...ranked.filter((c) => !ads.has(c.row.id))];
    const say = <T extends { text: string }>(r: T): T | { text: string } => (explain ? r : { text: r.text });
    return {
      total: ranked.length,
      page,
      pageSize: PAGE_SIZE,
      relaxed,
      ...(explain && { inference: { facts: inference.facts, trace: inference.trace, hard: [...chosen, ...inference.hard], soft: inference.soft } }),
      items: shown.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(({ row, nightlyPrice, total, distance, score, reasons, missing, failed }) => {
        const { description: _, media, ...view } = toView(row);
        return { ...view, sponsored: ads.has(row.id), cover: media.find((m) => m.kind === 'IMAGE')?.url ?? null, nightlyPrice, total, distanceKm: distance, score, reasons: reasons.map(say), missing: missing.map(say), failed: failed.map((f) => f.because) };
      }),
    };
  }
}
