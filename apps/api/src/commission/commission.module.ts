import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, Injectable, Module, NotFoundException, Param, Post, Put, Query } from '@nestjs/common';
import { IsInt, IsNumber, IsOptional, IsString, IsUUID, Matches, Max, MaxLength, Min, ValidateIf } from 'class-validator';
import { IdPipe } from '../common/id.pipe.js';
import { type CurrentUser, Roles, User } from '../auth/auth.guard.js';
import { audit } from '../common/audit.js';
import { currentBps, defaultBps, MAX_PERCENT, RATE_KEY, revenueOf, toBps, toPercent } from '../common/commission.js';
import { formatDate, today } from '../common/dates.js';
import { PrismaService, type Tx } from '../common/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const RATE_RULE = { message: `Tỷ lệ từ 0 tới ${MAX_PERCENT}%, tối đa một chữ số thập phân` };

export class RateDto {
  @IsNumber({ maxDecimalPlaces: 1 }, RATE_RULE) @Min(0, RATE_RULE) @Max(MAX_PERCENT, RATE_RULE) percent: number;
}
export class HostRateDto {
  /** null để quay về tỷ lệ chung */
  @ValidateIf((o: HostRateDto) => o.percent !== null) @IsNumber({ maxDecimalPlaces: 1 }, RATE_RULE) @Min(0, RATE_RULE) @Max(MAX_PERCENT, RATE_RULE) percent: number | null;
}
export class SettleDto {
  @IsUUID() hostId: string;
  @Matches(MONTH, { message: 'Tháng phải có dạng YYYY-MM' }) month: string;
  /** Số tiền admin nhìn thấy lúc bấm. Lệch với số hiện tại thì từ chối, để không đối soát nhầm đơn vừa phát sinh. */
  @IsInt() payable: number;
  @IsOptional() @IsString() @MaxLength(300) note?: string;
}

/** Khoảng thời gian của một tháng theo giờ Việt Nam. */
export function monthRange(month: string) {
  if (!MONTH.test(month)) throw new BadRequestException('Tháng phải có dạng YYYY-MM');
  const [y, m] = month.split('-').map(Number) as [number, number];
  const next = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, '0')}`;
  return { gte: new Date(`${month}-01T00:00:00+07:00`), lt: new Date(`${next}-01T00:00:00+07:00`) };
}

const select = {
  id: true, code: true, status: true, total: true, commissionBps: true, commissionAmount: true, keptAmount: true, earnedAt: true, settlementId: true,
  property: { select: { title: true, hostId: true } }, settlement: { select: { createdAt: true, note: true } },
} satisfies Prisma.BookingSelect;
type Row = Prisma.BookingGetPayload<{ select: typeof select }>;

/** payable dương là web phải chuyển cho chủ nhà, âm là chủ nhà phải nộp thêm cho web. */
const line = (b: Row) => ({
  id: b.id, code: b.code, title: b.property.title, status: b.status, earnedAt: b.earnedAt, percent: toPercent(b.commissionBps),
  revenue: revenueOf(b), commission: b.commissionAmount, kept: b.keptAmount, payable: b.keptAmount - b.commissionAmount, settlementId: b.settlementId, settledAt: b.settlement?.createdAt ?? null,
});
type Line = ReturnType<typeof line>;
export function sum(lines: Line[]) {
  const t = { bookings: lines.length, revenue: 0, commission: 0, kept: 0, payable: 0, unsettled: 0, unsettledPayable: 0 };
  for (const l of lines) {
    t.revenue += l.revenue; t.commission += l.commission; t.kept += l.kept; t.payable += l.payable;
    if (!l.settlementId) { t.unsettled++; t.unsettledPayable += l.payable; }
  }
  return t;
}

@Injectable()
export class CommissionService {
  constructor(private db: PrismaService) {}

  private async lines(tx: Tx, month: string, hostId?: string) {
    const rows = await tx.booking.findMany({ where: { earnedAt: monthRange(month), ...(hostId && { property: { hostId } }) }, select, orderBy: { earnedAt: 'desc' } });
    return rows.map((b) => ({ hostId: b.property.hostId, ...line(b) }));
  }

  async report(month: string) {
    const [lines, base, users] = await Promise.all([
      this.lines(this.db, month), defaultBps(this.db),
      this.db.user.findMany({ where: { OR: [{ role: 'HOST' }, { properties: { some: {} } }] }, select: { id: true, fullName: true, email: true, commissionBps: true }, orderBy: { fullName: 'asc' } }),
    ]);
    const hosts = users.map(({ commissionBps, ...u }) => {
      const own = lines.filter((l) => l.hostId === u.id);
      return { ...u, customPercent: commissionBps === null ? null : toPercent(commissionBps), percent: toPercent(commissionBps ?? base), totals: sum(own), lines: own };
    });
    return { month, defaultPercent: toPercent(base), totals: sum(lines), hosts };
  }

  async earnings(hostId: string, month: string) {
    const lines = await this.lines(this.db, month, hostId);
    return { month, percent: toPercent(await currentBps(this.db, hostId)), totals: sum(lines), lines };
  }

  setDefault(adminId: string, percent: number) {
    return this.db.$transaction(async (tx) => {
      const from = toPercent(await defaultBps(tx));
      const value = toBps(percent);
      await tx.setting.upsert({ where: { key: RATE_KEY }, create: { key: RATE_KEY, value }, update: { value } });
      await audit(tx, adminId, 'commission.default', 'Tỷ lệ chung', { from, to: percent });
      return { percent };
    });
  }

  setHost(adminId: string, id: string, percent: number | null) {
    return this.db.$transaction(async (tx) => {
      const user = await tx.user.findFirst({ where: { id, OR: [{ role: 'HOST' }, { properties: { some: {} } }] }, select: { email: true, commissionBps: true } });
      if (!user) throw new NotFoundException('Không tìm thấy chủ nhà');
      await tx.user.update({ where: { id }, data: { commissionBps: percent === null ? null : toBps(percent) } });
      await audit(tx, adminId, 'commission.host', user.email, { from: user.commissionBps === null ? null : toPercent(user.commissionBps), to: percent });
      return { percent };
    });
  }

  /** Đánh dấu đã đối soát mọi đơn còn lại trong tháng của một chủ nhà. Đây là thao tác ghi sổ, hệ thống không tự chuyển tiền. */
  settle(adminId: string, { hostId, month, payable, note = '' }: SettleDto) {
    return this.db.$transaction(async (tx) => {
      const open = (await this.lines(tx, month, hostId)).filter((l) => !l.settlementId);
      if (!open.length) throw new ConflictException('Không còn đơn nào cần đối soát trong tháng này');
      if (sum(open).payable !== payable) throw new ConflictException('Số tiền vừa thay đổi, hãy tải lại trang');
      const { id, host } = await tx.settlement.create({ data: { hostId, adminId, note, payable }, include: { host: { select: { email: true } } } });
      const { count } = await tx.booking.updateMany({ where: { id: { in: open.map((l) => l.id) }, settlementId: null }, data: { settlementId: id } });
      // Hai người bấm cùng lúc: người sau không gom đủ đơn nên cả giao dịch bị hủy
      if (count !== open.length) throw new ConflictException('Đơn vừa được đối soát, hãy tải lại trang');
      await audit(tx, adminId, 'settlement.create', host.email, { settlementId: id, month, payable, bookings: open.map((l) => l.code), note });
      return { id, bookings: count, payable };
    });
  }

  /** Bỏ một lần đối soát bấm nhầm. Bản ghi cũ vẫn còn và được đánh dấu hủy, các đơn quay lại chưa đối soát. */
  undo(adminId: string, id: string) {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.settlement.updateMany({ where: { id, voidedAt: null }, data: { voidedAt: new Date() } });
      if (!count) throw new NotFoundException('Không tìm thấy lần đối soát');
      const s = await tx.settlement.findUniqueOrThrow({ where: { id }, include: { host: { select: { email: true } }, bookings: { select: { code: true } } } });
      await tx.booking.updateMany({ where: { settlementId: id }, data: { settlementId: null } });
      await audit(tx, adminId, 'settlement.void', s.host.email, { settlementId: id, payable: Number(s.payable), bookings: s.bookings.map((b) => b.code) });
    });
  }
}

const thisMonth = () => formatDate(today()).slice(0, 7);

@Roles('ADMIN')
@Controller('admin/commission')
export class AdminCommissionController {
  constructor(private service: CommissionService) {}
  @Get() report(@Query('month') month?: string) { return this.service.report(month ?? thisMonth()); }
  @Put('rate') rate(@User() user: CurrentUser, @Body() dto: RateDto) { return this.service.setDefault(user.id, dto.percent); }
  @Put('hosts/:id') host(@User() user: CurrentUser, @Param('id', IdPipe) id: string, @Body() dto: HostRateDto) { return this.service.setHost(user.id, id, dto.percent); }
  @Post('settlements') settle(@User() user: CurrentUser, @Body() dto: SettleDto) { return this.service.settle(user.id, dto); }
  @Delete('settlements/:id') @HttpCode(204) undo(@User() user: CurrentUser, @Param('id', IdPipe) id: string) { return this.service.undo(user.id, id); }
}

@Roles('HOST')
@Controller('host/earnings')
export class HostEarningsController {
  constructor(private service: CommissionService) {}
  @Get() mine(@User() user: CurrentUser, @Query('month') month?: string) { return this.service.earnings(user.id, month ?? thisMonth()); }
}

@Module({ controllers: [AdminCommissionController, HostEarningsController], providers: [CommissionService] })
export class CommissionModule {}
