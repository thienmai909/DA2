import { BadRequestException, ConflictException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { unlink } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { CurrentUser } from '../auth/auth.guard.js';
import { audit } from '../common/audit.js';
import { addDays, daysBetween, formatDate, parseDate, parseStay, today } from '../common/dates.js';
import { isOverlap } from '../common/db-errors.js';
import { env } from '../common/env.js';
import { lockHome, QUEUE } from '../common/lock-home.js';
import { quote } from '../common/pricing.js';
import { PrismaService } from '../common/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
import type { BlockDto, PropertyDto, UpdatePropertyDto } from './properties.dto.js';
import { LIMITS } from './properties.dto.js';
import { canonicalCity, CITIES, homeKey, issuesOf, measure } from './quality.js';

export const propertyInclude = {
  amenities: { include: { amenity: true } },
  media: { orderBy: { sort: 'asc' } },
  host: { select: { id: true, fullName: true } },
} satisfies Prisma.PropertyInclude;
type HomeStatus = 'APPROVED' | 'REJECTED' | 'HIDDEN';
type PropertyRow = Prisma.PropertyGetPayload<{ include: typeof propertyInclude }>;

export const toView = ({ amenities, media, ...p }: PropertyRow) => ({
  ...p,
  amenities: amenities.map((a) => a.amenity),
  media: media.map(({ id, kind, url, caption }) => ({ id, kind, url, caption })),
});

/** Kể lại những gì vừa đổi để ghi nhật ký. Trả về chuỗi rỗng khi không đổi gì. */
function changesOf(a: PropertyRow, b: PropertyRow) {
  const say = (v: unknown) => (v === null ? 'trống' : typeof v === 'number' ? v.toLocaleString('vi-VN') : String(v));
  const out = (Object.keys(LIMITS) as (keyof typeof LIMITS)[]).filter((k) => a[k] !== b[k]).map((k) => (k === 'description' || k === 'mapUrl' ? LIMITS[k].label : `${LIMITS[k].label} từ ${say(a[k])} thành ${say(b[k])}`));
  if (a.type !== b.type) out.push('Loại nhà');
  if (a.latitude !== b.latitude || a.longitude !== b.longitude) out.push('Tọa độ');
  if (a.amenities.map((x) => x.amenityCode).sort().join() !== b.amenities.map((x) => x.amenityCode).sort().join()) out.push('Tiện ích');
  if (a.media.map((m) => m.url + m.caption).join() !== b.media.map((m) => m.url + m.caption).join()) out.push('Ảnh và video');
  return out.join('; ');
}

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
    // Chủ nhà và quản trị viên thấy thêm những điểm nên xem lại
    return { ...toView(p), ...((user?.role === 'ADMIN' || user?.id === p.hostId) && { issues: issuesOf(measure(p)) }) };
  }

  /** Mọi thứ biểu mẫu nhập căn cần: giới hạn từng ô, tiện ích, gợi ý tên thành phố. */
  async form() {
    const [amenities, used] = await Promise.all([this.amenities(), this.db.property.findMany({ distinct: ['city'], select: { city: true } })]);
    return { limits: LIMITS, amenities, cities: [...new Set([...used.map((p) => p.city), ...CITIES])].sort((a, b) => a.localeCompare(b, 'vi')) };
  }

  async mine(hostId: string) {
    return (await this.db.property.findMany({ where: { hostId }, include: propertyInclude, orderBy: { createdAt: 'desc' } })).map(toView);
  }

  /** Thành phố viết theo một cách duy nhất, để bộ lọc không tách một nơi thành hai. */
  private async city(name: string) {
    return canonicalCity(name, (await this.db.property.findMany({ distinct: ['city'], select: { city: true } })).map((p) => p.city));
  }

  private async checkTwin(p: { title: string; city: string }, id?: string) {
    const twin = (await this.db.property.findMany({ where: { id: { not: id } }, select: { title: true, city: true } })).some((x) => homeKey(x) === homeKey(p));
    if (twin) throw new ConflictException(`${LIMITS.title.label}: đã có căn cùng tên ở ${p.city}, hãy đặt tên khác`);
  }

  /** by: mã quản trị viên khi quản trị viên thêm hộ chủ nhà, để ghi nhật ký. */
  async create(hostId: string, { amenities, media, ...data }: PropertyDto, { status = 'PENDING', by }: { status?: 'PENDING' | 'APPROVED'; by?: string } = {}) {
    await this.checkAmenities(amenities);
    data.city = await this.city(data.city);
    await this.checkTwin(data);
    return this.db.$transaction(async (tx) => {
      const p = await tx.property.create({
        data: { ...data, status, hostId, amenities: { create: amenities.map((amenityCode) => ({ amenityCode })) }, media: { create: media.map((m, sort) => ({ ...m, sort })) } },
        include: propertyInclude,
      });
      if (by) await audit(tx, by, 'property.create', p.title, { to: status });
      return { ...toView(p), issues: issuesOf(measure(p)) };
    });
  }

  async update(id: string, user: CurrentUser, { amenities, media, ...data }: UpdatePropertyDto) {
    const old = await this.owned(id, user);
    if (amenities) await this.checkAmenities(amenities);
    if (data.city) data.city = await this.city(data.city);
    const named = { title: data.title ?? old.title, city: data.city ?? old.city };
    if (homeKey(named) !== homeKey(old)) await this.checkTwin(named, id);
    return this.db.$transaction(async (tx) => {
      const before = await tx.property.findUniqueOrThrow({ where: { id }, include: propertyInclude });
      const p = await tx.property.update({
        where: { id },
        data: {
          ...data,
          ...(amenities && { amenities: { deleteMany: {}, create: amenities.map((amenityCode) => ({ amenityCode })) } }),
          ...(media && { media: { deleteMany: {}, create: media.map((m, sort) => ({ ...m, sort })) } }),
        },
        include: propertyInclude,
      });
      const changed = changesOf(before, p);
      if (old.hostId !== user.id && changed) await audit(tx, user.id, 'property.update', p.title, { changed });
      return { ...toView(p), issues: issuesOf(measure(p)) };
    });
  }

  async setStatus(adminId: string, id: string, status: HomeStatus) {
    if (!(await this.bulk(adminId, [id], status)).found) throw new NotFoundException('Không tìm thấy căn này');
    return { id, status };
  }

  /**
   * Đổi trạng thái hoặc xóa hẳn. Mọi cách ẩn, hiện, duyệt, xóa trong trang quản trị đều đi qua đây.
   * Căn từng có đơn đặt hoặc đơn quảng cáo thì không xóa, vì sổ giao dịch và đánh giá còn gắn với căn đó. Những căn này được trả về trong kept.
   */
  async bulk(adminId: string, ids: string[], action: HomeStatus | 'DELETE') {
    const { urls, ...result } = await this.db.$transaction(async (tx) => {
      // Khóa các căn trước khi đếm đơn, để đơn đặt đúng lúc đó phải đợi. Khóa theo thứ tự mã nên hai người cùng bấm không khóa chéo nhau.
      await tx.$queryRaw`SELECT "id" FROM "Property" WHERE "id" = ANY(${ids}) ORDER BY "id" FOR UPDATE`;
      const rows = await tx.property.findMany({ where: { id: { in: ids } }, orderBy: { title: 'asc' }, include: { host: { select: { fullName: true, email: true } }, media: { select: { url: true } }, _count: { select: { bookings: true, adOrders: true } } } });
      if (action !== 'DELETE') {
        const change = rows.filter((r) => r.status !== action);
        await tx.property.updateMany({ where: { id: { in: change.map((r) => r.id) } }, data: { status: action } });
        for (const r of change) await audit(tx, adminId, 'property.status', r.title, { from: r.status, to: action });
        return { found: rows.length, done: change.length, kept: [], urls: [] };
      }
      const free = rows.filter((r) => !r._count.bookings && !r._count.adOrders);
      await tx.property.deleteMany({ where: { id: { in: free.map((r) => r.id) } } });
      for (const r of free) await audit(tx, adminId, 'property.delete', r.title, { note: `${r.address}, ${r.city}. Chủ nhà ${r.host.fullName} (${r.host.email}). ${r.bedrooms} phòng ngủ, ${r.maxGuests} khách, ${r.basePrice.toLocaleString('vi-VN')} ₫ một đêm` });
      const kept = rows.filter((r) => !free.includes(r)).map((r) => ({ id: r.id, title: r.title, status: r.status, bookings: r._count.bookings, ads: r._count.adOrders }));
      return { found: rows.length, done: free.length, kept, urls: free.flatMap((r) => r.media.map((m) => m.url)) };
    }, { timeout: 30_000 });
    await this.dropFiles(urls).catch(() => undefined);
    return result;
  }

  /** Dọn ảnh đã tải lên của căn vừa xóa, trừ ảnh căn khác còn dùng. Dữ liệu đã xóa xong nên lỗi ở đây chỉ để thừa tệp. */
  private async dropFiles(urls: string[]) {
    const mine = [...new Set(urls)].filter((u) => /^\/api\/uploads\/[\da-f-]{36}\.webp$/.test(u));
    if (!mine.length) return;
    const used = new Set((await this.db.media.findMany({ where: { url: { in: mine } }, select: { url: true } })).map((m) => m.url));
    await Promise.allSettled(mine.filter((u) => !used.has(u)).map((u) => unlink(join(env.uploadDir, basename(u)))));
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
      const { id: blockId } = await this.db.$transaction(async (tx) => { await lockHome(tx, id); return tx.occupancy.create({ data: { propertyId: id, startDate, endDate, note: dto.note ?? '' } }); }, QUEUE);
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
    const p = await this.db.property.findUnique({ where: { id }, select: { hostId: true, title: true, city: true } });
    if (!p) throw new NotFoundException('Không tìm thấy căn này');
    if (p.hostId !== user.id && user.role !== 'ADMIN') throw new ForbiddenException('Đây không phải căn của bạn');
    return p;
  }

  private async checkAmenities(codes: string[]) {
    if ((await this.db.amenity.count({ where: { code: { in: codes } } })) !== codes.length) throw new BadRequestException('Có tiện ích không tồn tại');
  }
}
