import { BadRequestException, Body, ConflictException, Controller, Get, HttpCode, Injectable, Module, NotFoundException, Param, Post, Put } from '@nestjs/common';
import { IsBoolean, IsInt, IsString, IsUUID, Length, Max, Min } from 'class-validator';
import { randomInt } from 'node:crypto';
import { IdPipe } from '../common/id.pipe.js';
import { type CurrentUser, Roles, User } from '../auth/auth.guard.js';
import { audit } from '../common/audit.js';
import { PrismaService, type Tx } from '../common/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const DAY = 86_400_000;
const PAY_MINUTES = 30;
const newCode = () => 'QC' + Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[randomInt(32)]).join('');

export class PackageDto {
  @IsString() @Length(3, 60, { message: 'Tên gói từ 3 tới 60 ký tự' }) name: string;
  @IsInt() @Min(1) @Max(365) days: number;
  @IsInt({ message: 'Giá là số nguyên đồng' }) @Min(10_000, { message: 'Giá thấp nhất 10.000 ₫' }) @Max(100_000_000) price: number;
  @IsBoolean() active: boolean;
}
export class BuyAdDto {
  @IsUUID() propertyId: string;
  @IsUUID() packageId: string;
}

/** Tiền hoàn khi dừng quảng cáo: chưa chạy thì hoàn đủ, đang chạy thì hoàn theo số ngày trọn vẹn còn lại. */
export function adRefund(ad: { price: number; days: number; startAt: Date; endAt: Date }, now = new Date()) {
  if (now <= ad.startAt) return ad.price;
  const left = Math.max(0, Math.floor((ad.endAt.getTime() - now.getTime()) / DAY));
  return Math.floor((ad.price * left) / ad.days);
}

const include = { property: { select: { id: true, title: true, status: true } }, host: { select: { fullName: true, email: true } } } satisfies Prisma.AdOrderInclude;

@Injectable()
export class AdsService {
  constructor(private db: PrismaService) {}

  packages(all: boolean) { return this.db.adPackage.findMany({ where: all ? {} : { active: true }, orderBy: [{ active: 'desc' }, { days: 'asc' }] }); }

  /** Sửa giá không ảnh hưởng đơn đã tạo, vì đơn giữ bản sao tên, số ngày và giá. */
  savePackage(adminId: string, dto: PackageDto, id?: string) {
    return this.db.$transaction(async (tx) => {
      const old = id ? await tx.adPackage.findUnique({ where: { id } }) : null;
      if (id && !old) throw new NotFoundException('Không tìm thấy gói');
      const saved = id ? await tx.adPackage.update({ where: { id }, data: dto }) : await tx.adPackage.create({ data: dto });
      await audit(tx, adminId, 'ad_package.save', dto.name, { from: old && { name: old.name, days: old.days, price: old.price, active: old.active }, to: { ...dto } });
      return saved;
    });
  }

  list(hostId?: string) { return this.db.adOrder.findMany({ where: { hostId }, include, orderBy: { createdAt: 'desc' }, take: 200 }); }

  async buy(user: CurrentUser, dto: BuyAdDto) {
    const [property, pack] = await Promise.all([
      this.db.property.findFirst({ where: { id: dto.propertyId, hostId: user.id } }),
      this.db.adPackage.findFirst({ where: { id: dto.packageId, active: true } }),
    ]);
    if (!property) throw new NotFoundException('Không tìm thấy căn này');
    if (!pack) throw new NotFoundException('Gói này không còn bán');
    if (property.status !== 'APPROVED') throw new BadRequestException('Căn phải đang hiển thị thì mới quảng cáo được');
    return this.db.adOrder.create({ data: { code: newCode(), hostId: user.id, propertyId: property.id, packageId: pack.id, name: pack.name, days: pack.days, price: pack.price, expiresAt: new Date(Date.now() + PAY_MINUTES * 60_000) } });
  }

  /** Chạy quảng cáo sau khi tiền được xác nhận. Căn đang có quảng cáo thì gói mới nối tiếp vào cuối. */
  async activate(tx: Tx, id: string) {
    const ad = await tx.adOrder.findUniqueOrThrow({ where: { id } });
    // Khóa căn để hai gói mua cùng lúc không chồng thời gian lên nhau
    await tx.$queryRaw`SELECT 1 FROM "Property" WHERE "id" = ${ad.propertyId} FOR UPDATE`;
    const last = await tx.adOrder.findFirst({ where: { propertyId: ad.propertyId, status: 'ACTIVE', endAt: { gt: new Date() } }, orderBy: { endAt: 'desc' } });
    const startAt = last?.endAt ?? new Date();
    const { count } = await tx.adOrder.updateMany({ where: { id, status: 'PENDING' }, data: { status: 'ACTIVE', startAt, endAt: new Date(startAt.getTime() + ad.days * DAY) } });
    return count > 0;
  }

  /** Dừng quảng cáo. Tiền hoàn do máy chủ tính, admin chuyển khoản bên ngoài và hệ thống ghi sổ. */
  stop(adminId: string, id: string) {
    return this.db.$transaction(async (tx) => {
      const now = new Date();
      const ad = await tx.adOrder.findUnique({ where: { id } });
      if (!ad) throw new NotFoundException('Không tìm thấy quảng cáo');
      if (ad.status !== 'ACTIVE' || ad.endAt! <= now) throw new ConflictException('Quảng cáo này không còn chạy');
      const refundAmount = adRefund({ ...ad, startAt: ad.startAt!, endAt: ad.endAt! }, now);
      const { count } = await tx.adOrder.updateMany({ where: { id, status: 'ACTIVE' }, data: { status: 'STOPPED', refundAmount, endAt: now < ad.startAt! ? ad.startAt : now } });
      if (!count) throw new ConflictException('Quảng cáo vừa được cập nhật, hãy tải lại trang');
      if (refundAmount > 0) await tx.payment.create({ data: { adOrderId: id, kind: 'REFUND', amount: refundAmount, status: 'SUCCEEDED', provider: 'manual', providerRef: `refund-ad-${id}`, settledAt: now } });
      await audit(tx, adminId, 'ad.stop', ad.code, { refundAmount });
      return { refundAmount };
    });
  }
}

@Roles('HOST')
@Controller('host')
export class HostAdsController {
  constructor(private ads: AdsService) {}
  @Get('ad-packages') packages() { return this.ads.packages(false); }
  @Get('ads') mine(@User() user: CurrentUser) { return this.ads.list(user.id); }
  @Post('ads') buy(@User() user: CurrentUser, @Body() dto: BuyAdDto) { return this.ads.buy(user, dto); }
}

@Roles('ADMIN')
@Controller('admin')
export class AdminAdsController {
  constructor(private ads: AdsService) {}
  @Get('ad-packages') packages() { return this.ads.packages(true); }
  @Post('ad-packages') create(@User() user: CurrentUser, @Body() dto: PackageDto) { return this.ads.savePackage(user.id, dto); }
  @Put('ad-packages/:id') update(@User() user: CurrentUser, @Param('id', IdPipe) id: string, @Body() dto: PackageDto) { return this.ads.savePackage(user.id, dto, id); }
  @Get('ads') all() { return this.ads.list(); }
  @Post('ads/:id/stop') @HttpCode(200) stop(@User() user: CurrentUser, @Param('id', IdPipe) id: string) { return this.ads.stop(user.id, id); }
}

@Module({ controllers: [HostAdsController, AdminAdsController], providers: [AdsService], exports: [AdsService] })
export class AdsModule {}
