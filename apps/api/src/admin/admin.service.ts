import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { hashPassword } from '../auth/password.js';
import { audit } from '../common/audit.js';
import { isDuplicate } from '../common/db-errors.js';
import { PrismaService } from '../common/prisma.service.js';
import type { PropertyStatus, PropertyType } from '../generated/prisma/enums.js';
import { infer } from '../knowledge/engine.js';
import { lintRules } from '../knowledge/lint.js';
import { runScenarios, SCENARIOS } from '../knowledge/scenarios.js';
import { rank } from '../knowledge/scoring.js';
import type { Action, Rule } from '../knowledge/types.js';
import { validateRule } from '../knowledge/validate.js';
import { issuesOf, plain } from '../properties/quality.js';
import { factDomains } from '../search/criteria.js';
import { candidateOf, rankFields } from '../search/search.service.js';

export const PAGE_SIZE = 20;
interface Light {
  id: string; title: string; city: string; address: string; type: PropertyType; status: PropertyStatus; isSample: boolean; latitude: number; longitude: number; bedrooms: number; beds: number; maxGuests: number; areaM2: number | null;
  basePrice: number; weekendPrice: number | null; ratingAvg: number; ratingCount: number; createdAt: Date; updatedAt: Date; description: number; images: number; amenities: number; bookings: number; ads: number; hostId: string; hostName: string; hostEmail: string;
}
export interface HomeQuery { q?: string; status?: PropertyStatus; city?: string; type?: PropertyType; issue?: string; sample?: string; sort?: string; page?: number }

/** Mã tiện ích được nhắc tới trong một luật. */
const amenitiesIn = (rule: { conditions: unknown; actions: unknown }): string[] => {
  const { all = [], any = [] } = rule.conditions as Rule['conditions'];
  const values = [...[...all, ...any].filter((c) => c.fact === 'amenities').map((c) => c.value), ...(rule.actions as Action[]).filter((a) => a.type !== 'assert' && a.field === 'amenities').map((a) => a.value)];
  return values.flat().filter((v): v is string => typeof v === 'string');
};

@Injectable()
export class AdminService {
  constructor(private db: PrismaService) {}

  /** Đọc phần gọn của mọi căn rồi lọc trong bộ nhớ, để tìm được không dấu và lọc theo điểm cần xem lại. */
  async homes({ q, status, city, type, issue, sample, sort = 'new', page = 1 }: HomeQuery) {
    const rows = await this.db.$queryRaw<Light[]>`
      SELECT p."id", p."title", p."city", p."address", p."type"::text AS "type", p."status"::text AS "status", p."isSample", p."latitude", p."longitude", p."bedrooms", p."beds", p."maxGuests", p."areaM2", p."basePrice", p."weekendPrice",
        p."ratingAvg", p."ratingCount", p."createdAt", p."updatedAt", length(p."description") AS "description", h."id" AS "hostId", h."fullName" AS "hostName", h."email" AS "hostEmail",
        (SELECT count(*)::int FROM "Media" m WHERE m."propertyId" = p."id" AND m."kind" = 'IMAGE') AS "images", (SELECT count(*)::int FROM "PropertyAmenity" a WHERE a."propertyId" = p."id") AS "amenities",
        (SELECT count(*)::int FROM "Booking" b WHERE b."propertyId" = p."id") AS "bookings", (SELECT count(*)::int FROM "AdOrder" o WHERE o."propertyId" = p."id") AS "ads"
      FROM "Property" p JOIN "User" h ON h."id" = p."hostId"`;
    const words = plain(q ?? '').split(' ').filter(Boolean);
    const all = rows.map((r) => ({ ...r, issues: issuesOf(r) }));
    // Số ở từng nhãn trạng thái đếm theo các bộ lọc khác đang bật
    const base = all.filter((r) => (!city || r.city === city) && (!type || r.type === type) && (!issue || r.issues.length > 0) && (!sample || r.isSample === (sample === '1')) && (!words.length || ((text) => words.every((w) => text.includes(w)))(plain(`${r.title} ${r.city} ${r.address} ${r.hostName} ${r.hostEmail} ${r.id}`))));
    const counts = { all: base.length, PENDING: 0, APPROVED: 0, REJECTED: 0, HIDDEN: 0 };
    for (const r of base) counts[r.status]++;
    const found = status ? base.filter((r) => r.status === status) : base;
    const by: Record<string, (a: Light, b: Light) => number> = {
      new: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(), edited: (a, b) => b.updatedAt.getTime() - a.updatedAt.getTime(), title: (a, b) => a.title.localeCompare(b.title, 'vi'),
      cheap: (a, b) => a.basePrice - b.basePrice, dear: (a, b) => b.basePrice - a.basePrice, rating: (a, b) => b.ratingAvg - a.ratingAvg,
    };
    found.sort((a, b) => (by[sort] ?? by.new!)(a, b) || a.title.localeCompare(b.title, 'vi') || (a.id < b.id ? -1 : 1));
    const shown = found.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
    const covers = await this.db.media.findMany({ where: { propertyId: { in: shown.map((r) => r.id) }, kind: 'IMAGE' }, orderBy: { sort: 'asc' }, distinct: ['propertyId'], select: { propertyId: true, url: true } });
    const cover = new Map(covers.map((c) => [c.propertyId, c.url]));
    const sampleHomes = all.filter((r) => r.isSample);
    return {
      total: found.length, page, pageSize: PAGE_SIZE, counts, cities: [...new Set(all.map((r) => r.city))].sort((a, b) => a.localeCompare(b, 'vi')),
      sample: { total: sampleHomes.length, visible: sampleHomes.filter((r) => r.status === 'APPROVED').length }, real: all.length - sampleHomes.length,
      items: shown.map(({ description: _d, latitude: _a, longitude: _o, ...r }) => ({ ...r, cover: cover.get(r.id) ?? null })),
    };
  }

  /** Ẩn hoặc hiện lại cả loạt căn mẫu. Không xóa gì: đơn, đánh giá và số liệu cũ giữ nguyên. */
  async sample(adminId: string, visible: boolean) {
    return this.db.$transaction(async (tx) => {
      const { count } = await tx.property.updateMany({ where: { isSample: true, status: visible ? 'HIDDEN' : 'APPROVED' }, data: { status: visible ? 'APPROVED' : 'HIDDEN' } });
      if (count) await audit(tx, adminId, 'property.sample', visible ? 'Hiện lại căn mẫu' : 'Ẩn căn mẫu', { homes: count });
      return { count };
    });
  }

  async hosts() {
    const rows = await this.db.user.findMany({ where: { role: 'HOST' }, orderBy: { fullName: 'asc' }, select: { id: true, fullName: true, email: true, phone: true, active: true, createdAt: true, _count: { select: { properties: true } } } });
    return rows.map(({ _count, ...h }) => ({ ...h, homes: _count.properties }));
  }
  async editHost(adminId: string, id: string, { fullName, email, phone = null }: { fullName: string; email: string; phone?: string | null }) {
    const old = await this.db.user.findFirst({ where: { id, role: 'HOST' } });
    if (!old) throw new NotFoundException('Không tìm thấy chủ nhà');
    const say = (h: { fullName: string; email: string; phone: string | null }) => [h.fullName, h.email, h.phone].filter(Boolean).join(', ');
    const now = { fullName, email, phone };
    if (say(old) === say(now)) return { id };
    try {
      await this.db.$transaction(async (tx) => { await tx.user.update({ where: { id }, data: now }); await audit(tx, adminId, 'host.update', fullName, { from: say(old), to: say(now) }); });
      return { id };
    } catch (e) {
      if (isDuplicate(e)) throw new ConflictException('Email này đã có tài khoản');
      throw e;
    }
  }
  /** Chỉ xóa được tài khoản chưa dùng tới: chưa có căn, đơn, quảng cáo hay lần đối soát nào. */
  async removeHost(adminId: string, id: string) {
    await this.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${id} FOR UPDATE`;
      const h = await tx.user.findFirst({ where: { id, role: 'HOST' }, include: { _count: true } });
      if (!h) throw new NotFoundException('Không tìm thấy chủ nhà');
      if (h._count.properties) throw new BadRequestException(`${h.fullName} đang có ${h._count.properties} căn. Hãy xóa hẳn các căn đó trước.`);
      if (Object.values(h._count).some(Boolean)) throw new BadRequestException(`${h.fullName} đã có giao dịch trên web nên không xóa được`);
      await tx.user.delete({ where: { id } });
      await audit(tx, adminId, 'host.delete', h.fullName, { note: h.email });
    });
  }
  async addHost(adminId: string, { password, ...data }: { email: string; fullName: string; phone?: string; password: string }) {
    const passwordHash = await hashPassword(password);
    try {
      return await this.db.$transaction(async (tx) => {
        const { id } = await tx.user.create({ data: { ...data, role: 'HOST', passwordHash } });
        await audit(tx, adminId, 'host.create', data.fullName, { note: data.email });
        return { id };
      });
    } catch (e) {
      if (isDuplicate(e)) throw new ConflictException('Email này đã có tài khoản');
      throw e;
    }
  }

  async amenities() {
    const [list, rules] = await Promise.all([this.db.amenity.findMany({ orderBy: [{ group: 'asc' }, { name: 'asc' }], include: { _count: { select: { properties: true } } } }), this.db.rule.findMany({ select: { code: true, conditions: true, actions: true } })]);
    return list.map(({ _count, ...a }) => ({ ...a, homes: _count.properties, rules: rules.filter((r) => amenitiesIn(r).includes(a.code)).map((r) => r.code).sort() }));
  }
  async addAmenity(adminId: string, { code, name, group }: { code?: string; name: string; group: string }) {
    // Mã dùng trong luật và tệp Excel nên không đổi được về sau
    const made = code || plain(name).replace(/ /g, '_').replace(/^(\d)/, 'x_$1').slice(0, 40);
    const same = (await this.db.amenity.findMany()).find((a) => a.code === made || plain(a.name) === plain(name));
    if (same) throw new ConflictException(`Đã có tiện ích "${same.name}" (mã ${same.code})`);
    return this.db.$transaction(async (tx) => {
      const a = await tx.amenity.create({ data: { code: made, name, group } });
      await audit(tx, adminId, 'amenity.save', name, { note: `Thêm mới, mã ${made}` });
      return a;
    });
  }
  async editAmenity(adminId: string, code: string, { name, group }: { name: string; group: string }) {
    const all = await this.db.amenity.findMany();
    const old = all.find((a) => a.code === code);
    if (!old) throw new NotFoundException('Không tìm thấy tiện ích');
    if (all.some((a) => a.code !== code && plain(a.name) === plain(name))) throw new ConflictException('Đã có tiện ích khác cùng tên');
    return this.db.$transaction(async (tx) => {
      await audit(tx, adminId, 'amenity.save', name, { from: `${old.name}, ${old.group}`, to: `${name}, ${group}` });
      return tx.amenity.update({ where: { code }, data: { name, group } });
    });
  }
  async removeAmenity(adminId: string, code: string) {
    const a = (await this.amenities()).find((x) => x.code === code);
    if (!a) throw new NotFoundException('Không tìm thấy tiện ích');
    if (a.homes || a.rules.length) throw new BadRequestException(`Tiện ích đang được dùng ở ${[a.homes && `${a.homes} căn`, a.rules.length && `luật ${a.rules.join(', ')}`].filter(Boolean).join(' và ')}, nên chưa xóa được`);
    await this.db.$transaction(async (tx) => { await tx.amenity.delete({ where: { code } }); await audit(tx, adminId, 'amenity.delete', a.name, { note: `Mã ${code}` }); });
  }

  /** Những việc quản trị viên cần xử lý, việc nào không có thì trả 0. */
  async overview() {
    const [homes, refunds, refundSum, extra, unsettled, unsettledSum, hosts, confirm, amenities, rules] = await Promise.all([
      this.homes({}), this.db.booking.count({ where: { status: 'REFUND_PENDING' } }), this.db.booking.aggregate({ where: { status: 'REFUND_PENDING' }, _sum: { refundAmount: true } }),
      this.db.payment.count({ where: { status: 'NEEDS_REFUND' } }), this.db.booking.count({ where: { earnedAt: { not: null }, settlementId: null } }),
      this.db.booking.aggregate({ where: { earnedAt: { not: null }, settlementId: null }, _sum: { commissionAmount: true } }), this.db.user.count({ where: { role: 'HOST' } }),
      this.db.booking.count({ where: { status: 'DEPOSIT_PAID' } }), this.db.amenity.findMany({ select: { code: true } }), this.db.rule.findMany({ where: { enabled: true } }),
    ]);
    const codes = amenities.map((a) => a.code);
    const list = rules as unknown as Rule[];
    return {
      pending: homes.counts.PENDING, visible: homes.counts.APPROVED, homes: homes.counts.all, sample: homes.sample, hosts,
      issues: (await this.homes({ issue: '1', status: 'APPROVED' })).total, refunds, refundAmount: refundSum._sum.refundAmount ?? 0, extra, confirm,
      unsettled, commission: unsettledSum._sum.commissionAmount ?? 0,
      rules: { on: list.length, warnings: lintRules(list, { facts: factDomains([], codes), amenities: codes }).length, failed: runScenarios(list.filter((x) => validateRule(x).length === 0)).filter((x) => !x.ok).length },
    };
  }

  /** Sức khỏe của hệ chuyên gia: soát luật, chạy tình huống chuẩn trên dữ liệu cố định, rồi chạy lại trên các căn đang hiển thị. */
  async health() {
    const [rows, amenities, homes] = await Promise.all([this.db.rule.findMany({ where: { enabled: true } }), this.db.amenity.findMany(), this.db.property.findMany({ where: { status: 'APPROVED' }, select: { ...rankFields, title: true } })]);
    const rules = rows as unknown as Rule[];
    const active = rules.filter((r) => validateRule(r).length === 0);
    const codes = amenities.map((a) => a.code);
    const items = homes.map((h) => ({ id: h.id, title: h.title, candidate: candidateOf(h) }));
    const results = runScenarios(active);
    const owned = new Set(homes.flatMap((h) => h.amenities.map((a) => a.amenityCode)));
    const wanted = [...new Set(active.flatMap((r) => (r.kind === 'INFER' ? [] : amenitiesIn(r))))];
    return {
      rules: { on: rows.length, off: await this.db.rule.count({ where: { enabled: false } }) }, homes: homes.length,
      warnings: lintRules(rules, { facts: factDomains([], codes), amenities: codes }),
      scenarios: SCENARIOS.map((s, i) => {
        const { relaxed, ranked } = rank(items, s.chosen ?? [], infer(active, s.facts));
        return { ...results[i]!, real: { total: ranked.length, relaxed, top: ranked.slice(0, 3).map((r) => ({ id: r.item.id, title: r.item.title, score: r.score })) } };
      }),
      /** Tiện ích mà luật tìm tới nhưng chưa căn nào có, nên luật đó chưa giúp được gì */
      unowned: amenities.filter((a) => wanted.includes(a.code) && !owned.has(a.code)).map((a) => ({ ...a, rules: active.filter((r) => amenitiesIn(r).includes(a.code)).map((r) => r.code) })),
    };
  }
}
