import { BadRequestException, Injectable } from '@nestjs/common';
import { addDays, parseStay } from '../common/dates.js';
import { isWeekendNight, quote } from '../common/pricing.js';
import { PrismaService } from '../common/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import { infer } from '../knowledge/engine.js';
import { failedCriteria, score } from '../knowledge/scoring.js';
import type { Candidate, Facts, HardCriterion, Rule } from '../knowledge/types.js';
import { activeOverlap, propertyInclude, toView } from '../properties/properties.service.js';
import { boundingBox, distanceKm, type Point } from './geo.js';
import type { NeedsDto, SearchDto } from './search.dto.js';

const PAGE_SIZE = 12;

@Injectable()
export class SearchService {
  constructor(private db: PrismaService) {}

  async activeRules(): Promise<Rule[]> {
    // Luật đã được validateRule kiểm tra khi lưu nên có thể ép kiểu JSON
    return (await this.db.rule.findMany({ where: { enabled: true } })) as unknown as Rule[];
  }

  /** Chuẩn hóa nhu cầu của khách thành sự kiện ban đầu và tiêu chí khách tự chọn. */
  prepare(dto: NeedsDto) {
    if (!!dto.checkIn !== !!dto.checkOut) throw new BadRequestException('Cần chọn cả ngày nhận và ngày trả phòng');
    if ((dto.latitude === undefined) !== (dto.longitude === undefined)) throw new BadRequestException('Tọa độ không đầy đủ');
    if (dto.radiusKm !== undefined && dto.latitude === undefined) throw new BadRequestException('Cần chọn điểm trung tâm để lọc khoảng cách');
    if (dto.minPrice !== undefined && dto.maxPrice !== undefined && dto.minPrice > dto.maxPrice) throw new BadRequestException('Giá thấp nhất đang lớn hơn giá cao nhất');
    if ((dto.children ?? 0) + (dto.elderly ?? 0) > (dto.guests ?? 60)) throw new BadRequestException('Số trẻ em và người lớn tuổi vượt quá tổng số khách');

    const stay = dto.checkIn && dto.checkOut ? parseStay(dto.checkIn, dto.checkOut) : null;
    const center: Point | null = dto.latitude !== undefined && dto.longitude !== undefined ? { latitude: dto.latitude, longitude: dto.longitude } : null;

    const facts: Facts = {};
    for (const key of ['groupType', 'purpose', 'guests', 'children', 'elderly', 'city', 'minPrice', 'maxPrice', 'minBedrooms', 'radiusKm', 'propertyType'] as const) {
      const value = dto[key];
      if (value !== undefined) facts[key] = value;
    }
    if (dto.amenities?.length) facts.amenities = dto.amenities;
    if (stay) {
      facts.nights = stay.nights;
      facts.month = stay.from.getUTCMonth() + 1;
      facts.includesWeekend = Array.from({ length: stay.nights }, (_, i) => addDays(stay.from, i)).some(isWeekendNight);
    }

    const chosen: HardCriterion[] = [];
    const choose = (field: HardCriterion['field'], op: HardCriterion['op'], value: HardCriterion['value'] | undefined, because: string) => {
      if (value !== undefined) chosen.push({ field, op, value, because, source: 'USER' });
    };
    choose('nightlyPrice', 'gte', dto.minPrice, 'Giá từ mức bạn chọn');
    choose('nightlyPrice', 'lte', dto.maxPrice, 'Giá trong ngân sách');
    choose('bedrooms', 'gte', dto.minBedrooms, 'Đủ số phòng ngủ bạn chọn');
    choose('distanceKm', 'lte', dto.radiusKm, 'Trong khoảng cách bạn chọn');
    choose('amenities', 'includes', facts.amenities, 'Có đủ tiện ích bạn chọn');
    return { facts, chosen, stay, center };
  }

  async search(dto: SearchDto) {
    const { facts, chosen, stay, center } = this.prepare(dto);
    const { sort = 'match', page = 1 } = dto;
    if (sort === 'distance' && !center) throw new BadRequestException('Cần chọn điểm trung tâm để xếp theo khoảng cách');
    const inference = infer(await this.activeRules(), facts);

    // Bước 1: CSDL loại nhanh những căn chắc chắn không đạt lựa chọn của khách
    const where: Prisma.PropertyWhereInput = {
      status: 'APPROVED',
      ...(dto.city && { city: dto.city }),
      ...(dto.propertyType && { type: dto.propertyType }),
      ...(dto.guests && { maxGuests: { gte: dto.guests } }),
      ...(dto.minBedrooms && { bedrooms: { gte: dto.minBedrooms } }),
      ...(dto.amenities?.length && { AND: dto.amenities.map((amenityCode) => ({ amenities: { some: { amenityCode } } })) }),
      ...(center && dto.radiusKm && boundingBox(center, dto.radiusKm)),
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
        ...(dto.guests && { pricePerGuest: Math.round(nightlyPrice / dto.guests) }),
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

    return {
      total: ranked.length,
      page,
      pageSize: PAGE_SIZE,
      relaxed,
      inference: { facts: inference.facts, trace: inference.trace, hard: [...chosen, ...inference.hard], soft: inference.soft },
      items: ranked.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE).map(({ row, nightlyPrice, total, distance, score, reasons, missing, failed }) => {
        const { description: _, media, ...view } = toView(row);
        return { ...view, cover: media.find((m) => m.kind === 'IMAGE')?.url ?? null, nightlyPrice, total, distanceKm: distance, score, reasons, missing, failed: failed.map((f) => f.because) };
      }),
    };
  }
}
