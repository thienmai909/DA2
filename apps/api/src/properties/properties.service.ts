import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { CurrentUser } from '../auth/auth.guard.js';
import { addDays, daysBetween, formatDate, parseDate, parseStay, today } from '../common/dates.js';
import { isOverlap } from '../common/db-errors.js';
import { quote } from '../common/pricing.js';
import { PrismaService } from '../common/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { BlockDto, PropertyDto, UpdatePropertyDto } from './properties.dto.js';

export const propertyInclude = {
  amenities: { include: { amenity: true } },
  media: { orderBy: { sort: 'asc' } },
  host: { select: { id: true, fullName: true } },
} satisfies Prisma.PropertyInclude;
type PropertyRow = Prisma.PropertyGetPayload<{ include: typeof propertyInclude }>;

export const toView = ({ amenities, media, ...p }: PropertyRow) => ({
  ...p,
  amenities: amenities.map((a) => a.amenity),
  media: media.map(({ id, kind, url, caption }) => ({ id, kind, url, caption })),
});

/** Điều kiện CSDL: khoảng chiếm chỗ giao với [from, to), bỏ qua đơn chờ cọc đã quá hạn. */
export const activeOverlap = (from: Date, to: Date): Prisma.OccupancyWhereInput => ({
  startDate: { lt: to },
  endDate: { gt: from },
  NOT: { booking: { is: { status: 'PENDING_DEPOSIT', holdExpiresAt: { lte: new Date() } } } },
});

@Injectable()
export class PropertiesService {
  constructor(private db: PrismaService) {}

  amenities = () => this.db.amenity.findMany({ orderBy: [{ group: 'asc' }, { name: 'asc' }] });

  async get(id: string, user?: CurrentUser) {
    const p = await this.db.property.findUnique({ where: { id }, include: propertyInclude });
    if (!p || (p.status !== 'APPROVED' && user?.role !== 'ADMIN' && user?.id !== p.hostId)) throw new NotFoundException('Không tìm thấy căn này');
    return toView(p);
  }

  async mine(hostId: string) {
    return (await this.db.property.findMany({ where: { hostId }, include: propertyInclude, orderBy: { createdAt: 'desc' } })).map(toView);
  }

  async forAdmin() {
    return (await this.db.property.findMany({ include: propertyInclude, orderBy: [{ status: 'asc' }, { createdAt: 'desc' }], take: 200 })).map(toView);
  }

  async create(hostId: string, { amenities, media, ...data }: PropertyDto) {
    await this.checkAmenities(amenities);
    const p = await this.db.property.create({
      data: { ...data, hostId, amenities: { create: amenities.map((amenityCode) => ({ amenityCode })) }, media: { create: media.map((m, sort) => ({ ...m, sort })) } },
      include: propertyInclude,
    });
    return toView(p);
  }

  async update(id: string, user: CurrentUser, { amenities, media, ...data }: UpdatePropertyDto) {
    await this.owned(id, user);
    if (amenities) await this.checkAmenities(amenities);
    const p = await this.db.property.update({
      where: { id },
      data: {
        ...data,
        ...(amenities && { amenities: { deleteMany: {}, create: amenities.map((amenityCode) => ({ amenityCode })) } }),
        ...(media && { media: { deleteMany: {}, create: media.map((m, sort) => ({ ...m, sort })) } }),
      },
      include: propertyInclude,
    });
    return toView(p);
  }

  async setStatus(id: string, status: 'APPROVED' | 'REJECTED' | 'HIDDEN') {
    const { count } = await this.db.property.updateMany({ where: { id }, data: { status } });
    if (!count) throw new NotFoundException('Không tìm thấy căn này');
    return { id, status };
  }

  /** Các khoảng ngày đã kín, không kèm lý do hay thông tin khách. */
  async calendar(id: string, fromText?: string, toText?: string) {
    const from = fromText ? parseDate(fromText) : today();
    const to = toText ? parseDate(toText) : addDays(from, 180);
    if (to <= from || daysBetween(from, to) > 600) throw new BadRequestException('Khoảng ngày không hợp lệ');
    const rows = await this.db.occupancy.findMany({ where: { propertyId: id, ...activeOverlap(from, to) }, orderBy: { startDate: 'asc' } });
    return rows.map((r) => ({ startDate: formatDate(r.startDate), endDate: formatDate(r.endDate) }));
  }

  async quote(id: string, checkIn: string, checkOut: string) {
    const { from, to, nights } = parseStay(checkIn, checkOut);
    const p = await this.db.property.findFirst({ where: { id, status: 'APPROVED' } });
    if (!p) throw new NotFoundException('Không tìm thấy căn này');
    const busy = await this.db.occupancy.count({ where: { propertyId: id, ...activeOverlap(from, to) } });
    return { available: busy === 0, ...quote(p, from, nights) };
  }

  async blocks(id: string, user: CurrentUser) {
    await this.owned(id, user);
    const rows = await this.db.occupancy.findMany({ where: { propertyId: id, bookingId: null, endDate: { gt: today() } }, orderBy: { startDate: 'asc' } });
    return rows.map((r) => ({ id: r.id, startDate: formatDate(r.startDate), endDate: formatDate(r.endDate), note: r.note }));
  }

  async block(id: string, user: CurrentUser, dto: BlockDto) {
    await this.owned(id, user);
    const startDate = parseDate(dto.startDate);
    const endDate = parseDate(dto.endDate);
    if (endDate <= startDate || startDate < today()) throw new BadRequestException('Khoảng ngày không hợp lệ');
    try {
      const { id: blockId } = await this.db.occupancy.create({ data: { propertyId: id, startDate, endDate, note: dto.note ?? '' } });
      return { id: blockId };
    } catch (e) {
      if (isOverlap(e)) throw new ConflictException('Khoảng ngày này đã có đơn đặt hoặc đã khóa');
      throw e;
    }
  }

  async unblock(id: string, blockId: string, user: CurrentUser) {
    await this.owned(id, user);
    await this.db.occupancy.deleteMany({ where: { id: blockId, propertyId: id, bookingId: null } });
  }

  private async owned(id: string, user: CurrentUser) {
    const p = await this.db.property.findUnique({ where: { id }, select: { hostId: true } });
    if (!p) throw new NotFoundException('Không tìm thấy căn này');
    if (p.hostId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('Đây không phải căn của bạn');
  }

  private async checkAmenities(codes: string[]) {
    if ((await this.db.amenity.count({ where: { code: { in: codes } } })) !== codes.length) throw new BadRequestException('Có tiện ích không tồn tại');
  }
}
