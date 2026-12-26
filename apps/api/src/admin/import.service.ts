import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import { plainToInstance } from 'class-transformer';
import { validateSync, type ValidationError } from 'class-validator';
import { createHash, randomUUID } from 'node:crypto';
import { audit } from '../common/audit.js';
import { PrismaService, type Tx } from '../common/prisma.service.js';
import { readCsv, readXlsx, type Sheet, SheetError, writeXlsx } from '../common/sheet.js';
import type { Prisma } from '../generated/prisma/client.js';
import { readMapUrl } from '../properties/map-url.js';
import { PropertyDto, UpdatePropertyDto } from '../properties/properties.dto.js';
import { canonicalCity, homeKey, issuesOf, measure, plain } from '../properties/quality.js';
import { type AmenityIndex, amenityIndex, columnOf, COLUMNS, isNone, type Key, LABEL, readAmenities, readLinks, readPoint, REQUIRED, whole } from './columns.js';

export const MAX_ROWS = 2000;
const TYPES: Record<string, 'HOMESTAY' | 'VILLA'> = { homestay: 'HOMESTAY', villa: 'VILLA', 'biet thu': 'VILLA' };
const TYPE_LABEL = { HOMESTAY: 'Homestay', VILLA: 'Villa' } as const;
const KINDS = { images: 'IMAGE', panoramas: 'PANORAMA', videos: 'VIDEO' } as const;
const NUMBERS = ['bedrooms', 'beds', 'bathrooms', 'maxGuests', 'areaM2', 'basePrice', 'weekendPrice', 'cleaningFee', 'depositPercent'] as const;
const vn = (n: number) => n.toLocaleString('vi-VN');

const full = { amenities: { select: { amenityCode: true }, orderBy: { amenityCode: 'asc' } }, media: { orderBy: { sort: 'asc' } }, host: { select: { email: true, fullName: true } } } satisfies Prisma.PropertyInclude;
type Home = Prisma.PropertyGetPayload<{ include: typeof full }>;
type Data = Partial<PropertyDto>;

export type RowAction = 'create' | 'update' | 'same' | 'skip' | 'error';
export interface PlanRow {
  /** Số dòng trong Excel */
  line: number;
  action: RowAction;
  title: string;
  city: string;
  host: string;
  /** Lý do dòng không nhập được, hoặc lý do bỏ qua */
  problems: string[];
  /** Nên xem lại nhưng vẫn nhập được */
  warnings: string[];
  changes: { label: string; from: string; to: string }[];
}
interface Work extends PlanRow { id?: string; hostId?: string; data?: Data; before?: Home }
export interface Plan { digest: string; ignored: string[]; totals: Record<RowAction, number>; rows: PlanRow[] }
type Drawn = Omit<Plan, 'rows'> & { rows: Work[] };

const messages = (errors: ValidationError[]): string[] => errors.flatMap((e) => [...Object.values(e.constraints ?? {}), ...messages(e.children ?? [])]);
const urlsOf = (home: Home, kind: string) => home.media.filter((m) => m.kind === kind).map((m) => m.url);

@Injectable()
export class ImportService {
  constructor(private db: PrismaService) {}

  /** Tệp mẫu (homes rỗng) hoặc tệp xuất. Cùng một cấu trúc nên tệp xuất ra sửa xong nhập lại được. */
  private async book(homes: Home[]) {
    const [amenities, hosts] = await Promise.all([
      this.db.amenity.findMany({ orderBy: [{ group: 'asc' }, { name: 'asc' }] }),
      this.db.user.findMany({ where: { role: 'HOST', active: true }, orderBy: { fullName: 'asc' }, select: { email: true, fullName: true } }),
    ]);
    const name = new Map(amenities.map((a) => [a.code, a.name]));
    const cell = (h: Home, key: Key): string | number | null => {
      if (key === 'type') return TYPE_LABEL[h.type];
      if (key === 'hostEmail') return h.host.email;
      if (key === 'point') return `${h.latitude}, ${h.longitude}`;
      if (key === 'amenities') return h.amenities.map((a) => name.get(a.amenityCode) ?? a.amenityCode).join('; ');
      if (key === 'images' || key === 'panoramas' || key === 'videos') return urlsOf(h, KINDS[key]).join('\n');
      return h[key];
    };
    const sheets: Sheet[] = [
      { name: 'Căn nhà', widths: COLUMNS.map((c) => c.width), rows: [COLUMNS.map((c) => c.label), ...homes.map((h) => COLUMNS.map((c) => cell(h, c.key)))] },
      { name: 'Hướng dẫn', widths: [20, 18, 90, 46], rows: [['Cột', 'Mức cần thiết', 'Cách điền', 'Ví dụ'], ...COLUMNS.map((c) => [c.label, c.need, c.help, c.example])] },
      { name: 'Tiện ích', widths: [28, 22, 20], rows: [['Tên', 'Mã', 'Nhóm'], ...amenities.map((a) => [a.name, a.code, a.group])] },
      { name: 'Chủ nhà', widths: [30, 34], rows: [['Họ tên', 'Email'], ...hosts.map((h) => [h.fullName, h.email])] },
    ];
    return writeXlsx(sheets);
  }
  template() { return this.book([]); }
  async export() { return this.book(await this.db.property.findMany({ include: full, orderBy: [{ city: 'asc' }, { title: 'asc' }] })); }

  async preview(file: Uint8Array) { return this.show(await this.plan(this.db, file)); }

  /** Lập lại kế hoạch trong giao dịch. Khác với bản đã xem trước thì dừng, để không ghi thứ quản trị viên chưa thấy. */
  async commit(adminId: string, file: Uint8Array, name: string, { digest, skipErrors, publish }: { digest: string; skipErrors: boolean; publish: boolean }) {
    return this.db.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(7300125)`;
      const { rows, ...plan } = await this.plan(tx, file);
      if (plan.digest !== digest) throw new ConflictException('Dữ liệu trên web đã thay đổi từ lúc bạn xem trước. Hãy xem trước lại rồi nhập.');
      if (plan.totals.error && !skipErrors) throw new BadRequestException(`Còn ${plan.totals.error} dòng lỗi`);
      const fresh = rows.filter((r) => r.action === 'create').map((r) => ({ id: randomUUID(), row: r, data: r.data as PropertyDto }));
      const edits = rows.filter((r) => r.action === 'update');
      if (!fresh.length && !edits.length) throw new BadRequestException('Không có dòng nào để nhập');
      for (let i = 0; i < fresh.length; i += 500) {
        const part = fresh.slice(i, i + 500);
        await tx.property.createMany({ data: part.map(({ id, row, data: { amenities: _a, media: _m, ...data } }) => ({ ...data, id, hostId: row.hostId!, status: publish ? 'APPROVED' as const : 'PENDING' as const })) });
        await tx.propertyAmenity.createMany({ data: part.flatMap(({ id, data }) => data.amenities.map((amenityCode) => ({ propertyId: id, amenityCode }))) });
        await tx.media.createMany({ data: part.flatMap(({ id, data }) => data.media.map((m, sort) => ({ ...m, propertyId: id, sort }))) });
      }
      for (const { id, data } of edits) {
        const { amenities, media, ...rest } = data!;
        await tx.property.update({ where: { id: id! }, data: {
          ...rest,
          ...(amenities && { amenities: { deleteMany: {}, create: amenities.map((amenityCode) => ({ amenityCode })) } }),
          ...(media && { media: { deleteMany: {}, create: media.map((m, sort) => ({ ...m, sort })) } }),
        } });
      }
      const result = { created: fresh.length, updated: edits.length, skipped: plan.totals.skip + plan.totals.same, failed: plan.totals.error };
      await audit(tx, adminId, 'property.import', name.slice(0, 120), result);
      return result;
    }, { timeout: 120_000, maxWait: 10_000 });
  }

  private show({ rows, ...plan }: Drawn): Plan {
    return { ...plan, rows: rows.map(({ line, action, title, city, host, problems, warnings, changes }) => ({ line, action, title, city, host, problems, warnings, changes })) };
  }

  private read(file: Uint8Array): string[][] {
    try {
      if (file[0] === 0x50 && file[1] === 0x4b) return readXlsx(file);
      if (file[0] === 0xd0 && file[1] === 0xcf) throw new SheetError('Tệp .xls đời cũ chưa đọc được. Trong Excel, chọn Lưu thành rồi chọn loại .xlsx.');
      return readCsv(file);
    } catch (e) {
      if (e instanceof SheetError) throw new BadRequestException(e.message);
      throw e;
    }
  }

  private async plan(db: Tx, file: Uint8Array): Promise<Drawn> {
    const sheet = this.read(file);
    const top = sheet.slice(0, 10).findIndex((r) => r.filter((c) => columnOf(c)).length >= 3);
    if (top < 0) throw new BadRequestException('Không thấy dòng tiêu đề. Hãy chép dữ liệu vào tệp mẫu, giữ nguyên tên các cột ở dòng đầu.');
    const columns = sheet[top]!.map((c) => columnOf(c));
    const twice = columns.find((c, i) => c && columns.indexOf(c) !== i);
    if (twice) throw new BadRequestException(`Cột "${LABEL[twice]}" xuất hiện hai lần`);
    const lines = sheet.map((cells, i) => ({ line: i + 1, cells })).slice(top + 1).filter((r) => r.cells.some((c) => c.trim()));
    if (!lines.length) throw new BadRequestException('Tệp chưa có dòng dữ liệu nào');
    if (lines.length > MAX_ROWS) throw new BadRequestException(`Tệp có ${vn(lines.length)} dòng. Mỗi lần nhập tối đa ${vn(MAX_ROWS)} dòng, hãy tách thành nhiều tệp.`);

    const texts = lines.map(({ line, cells }) => ({ line, get: Object.fromEntries(columns.flatMap((key, i) => (key && cells[i]?.trim() ? [[key, cells[i]!.normalize('NFC').trim()]] : []))) as Partial<Record<Key, string>> }));
    const ids = texts.flatMap((t) => (t.get.id && /^[\da-f-]{36}$/i.test(t.get.id) ? [t.get.id.toLowerCase()] : []));
    // Lần lượt từng câu, vì trong giao dịch chỉ có một kết nối
    const amenities = await db.amenity.findMany();
    const hosts = await db.user.findMany({ where: { role: 'HOST' }, select: { id: true, email: true, fullName: true, active: true } });
    const existing = await db.property.findMany({ select: { id: true, title: true, city: true } });
    const homes = await db.property.findMany({ where: { id: { in: ids } }, include: full });
    const context = {
      index: amenityIndex(amenities), names: new Map(amenities.map((a) => [a.code, a.name])), hosts: new Map(hosts.map((h) => [h.email.toLowerCase(), h])),
      cities: [...new Set(existing.map((p) => p.city))], homes: new Map(homes.map((h) => [h.id, h])),
      taken: new Map(existing.map((p) => [homeKey(p), 'trên web'])), seen: new Map<string, number>(),
    };
    const rows = texts.map((t) => this.row(t.line, t.get, context));
    const totals = { create: 0, update: 0, same: 0, skip: 0, error: 0 };
    for (const r of rows) totals[r.action]++;
    const digest = createHash('sha256').update(file).update(JSON.stringify(rows.map((r) => [r.line, r.action, r.id, r.hostId, r.data, r.before?.updatedAt]))).digest('hex');
    return { digest, ignored: sheet[top]!.filter((c, i) => c.trim() && !columns[i]), totals, rows };
  }

  private row(line: number, get: Partial<Record<Key, string>>, ctx: { index: AmenityIndex; names: Map<string, string>; hosts: Map<string, { id: string; email: string; fullName: string; active: boolean }>; cities: string[]; homes: Map<string, Home>; taken: Map<string, string>; seen: Map<string, number> }): Work {
    const problems: string[] = [], changes: Work['changes'] = [];
    const before = get.id ? ctx.homes.get(get.id.toLowerCase()) : undefined;
    const done = (action: RowAction, more: Partial<Work> = {}): Work => ({ line, action, title: get.title ?? before?.title ?? '', city: get.city ?? before?.city ?? '', host: before?.host.fullName ?? '', problems, warnings: [], changes, ...more });
    if (get.id && !before) { problems.push('Mã căn không tồn tại. Để trống nếu đây là căn mới.'); return done('error'); }
    if (get.id) {
      const first = ctx.seen.get(before!.id);
      if (first) { problems.push(`Mã căn đã có ở dòng ${first}`); return done('error'); }
      ctx.seen.set(before!.id, line);
    }

    // Đọc từng ô. Ô trống khi sửa nghĩa là giữ nguyên.
    const data: Data = {};
    for (const key of ['title', 'description', 'address'] as const) if (get[key]) data[key] = get[key];
    if (get.city) data.city = canonicalCity(get.city, ctx.cities);
    if (get.type) { const type = TYPES[plain(get.type)]; if (type) data.type = type; else problems.push('Loại nhà: chỉ nhận Homestay hoặc Villa'); }
    for (const key of NUMBERS) {
      const text = get[key];
      if (!text) continue;
      if ((key === 'weekendPrice' || key === 'areaM2') && isNone(text)) { data[key] = null; continue; }
      // Ô định dạng phần trăm trong Excel lưu 30% thành 0.3
      const n = key === 'depositPercent' && /^(0?\.\d+|1)$/.test(text) ? Math.round(Number(text) * 100) : whole(text);
      if (n === null) problems.push(`${LABEL[key]}: "${text.slice(0, 30)}" không phải số nguyên`); else data[key] = n;
    }
    if (get.point) { const p = readPoint(get.point); if (typeof p === 'string') problems.push(p); else Object.assign(data, p); }
    if (get.mapUrl) {
      const r = isNone(get.mapUrl) ? { url: null } : readMapUrl(get.mapUrl);
      if ('error' in r) problems.push(`${LABEL.mapUrl}: ${r.error}`); else data.mapUrl = r.url;
    }
    if (get.amenities) {
      const { codes, unknown } = isNone(get.amenities) ? { codes: [], unknown: [] } : readAmenities(get.amenities, ctx.index);
      if (unknown.length) problems.push(`Tiện ích chưa có trên web: ${unknown.join(', ')}. Sửa lại theo trang tính Tiện ích, hoặc thêm ở mục Tiện ích trước khi nhập.`);
      data.amenities = codes.sort();
    }
    const media = { images: before && urlsOf(before, 'IMAGE'), panoramas: before && urlsOf(before, 'PANORAMA'), videos: before && urlsOf(before, 'VIDEO') };
    let newMedia = false;
    for (const key of ['images', 'panoramas', 'videos'] as const) {
      if (!get[key]) continue;
      const { urls, errors } = isNone(get[key]) ? { urls: [], errors: [] } : readLinks(get[key], LABEL[key]);
      problems.push(...errors);
      if (urls.join('\n') !== (media[key] ?? []).join('\n')) newMedia = true;
      media[key] = urls;
    }
    if (newMedia || !before) {
      const caption = new Map(before?.media.map((m) => [m.url, m.caption]));
      data.media = (['images', 'panoramas', 'videos'] as const).flatMap((key) => (media[key] ?? []).map((url) => ({ kind: KINDS[key], url, caption: caption.get(url) ?? '' })));
    }

    const host = get.hostEmail ? ctx.hosts.get(get.hostEmail.toLowerCase()) : undefined;
    if (before) {
      if (get.hostEmail && get.hostEmail.toLowerCase() !== before.host.email.toLowerCase()) problems.push('Không đổi được chủ nhà của căn đã có, vì đơn và hoa hồng cũ đang gắn với chủ nhà này');
    } else {
      const missing = REQUIRED.filter((key) => !get[key]);
      if (missing.length) problems.push(`Còn thiếu: ${missing.map((k) => LABEL[k]).join(', ')}`);
      if (get.hostEmail && !host) problems.push(`Chưa có tài khoản chủ nhà ${get.hostEmail}. Thêm ở mục Chủ nhà trước khi nhập.`);
      else if (host && !host.active) problems.push(`Tài khoản chủ nhà ${get.hostEmail} đang bị khóa`);
      data.cleaningFee ??= 0;
      data.depositPercent ??= 30;
      data.amenities ??= [];
    }
    // Trường còn thiếu hoặc sai đã được báo ở trên, chỉ giữ lỗi của những trường đọc được
    const checked = plainToInstance(before ? UpdatePropertyDto : PropertyDto, data);
    problems.push(...new Set(messages(validateSync(checked).filter((e) => (data as Record<string, unknown>)[e.property] !== undefined))));

    const shown = { title: data.title ?? before?.title ?? '', city: data.city ?? before?.city ?? '', host: before?.host.fullName ?? host?.fullName ?? get.hostEmail ?? '' };
    if (problems.length) return done('error', shown);
    const after = { ...before, ...data, amenities: data.amenities ?? before?.amenities ?? [], media: data.media ?? before?.media ?? [] } as Parameters<typeof measure>[0];
    const warnings = issuesOf(measure(after));

    if (before) {
      // Đổi tên trùng với căn khác thì báo lỗi, giống khi sửa trong biểu mẫu
      const now = homeKey(shown);
      if (now !== homeKey(before)) {
        const where = ctx.taken.get(now);
        if (where) { problems.push(`Tên căn: đã có căn cùng tên ở ${shown.city} ${where}`); return done('error', shown); }
        ctx.taken.delete(homeKey(before));
        ctx.taken.set(now, `tại dòng ${line} của tệp này`);
      }
      const say = (label: string, from: string, to: string) => { if (from !== to) changes.push({ label, from, to }); };
      const short = (s: string) => (s.length > 90 ? `${s.slice(0, 90)}…` : s);
      for (const key of ['title', 'address', 'city', 'description'] as const) if (data[key] !== undefined && data[key] !== before[key]) say(LABEL[key], short(before[key]), short(data[key]));
      if (data.type) say(LABEL.type, TYPE_LABEL[before.type], TYPE_LABEL[data.type]);
      for (const key of NUMBERS) if (data[key] !== undefined) say(LABEL[key], before[key] === null ? 'không có' : vn(before[key]), data[key] === null ? 'không có' : vn(data[key]));
      if (data.latitude !== undefined) say(LABEL.point, `${before.latitude}, ${before.longitude}`, `${data.latitude}, ${data.longitude}`);
      if (data.mapUrl !== undefined) say(LABEL.mapUrl, short(before.mapUrl ?? 'không có'), short(data.mapUrl ?? 'không có'));
      const names = (codes: string[]) => codes.map((c) => ctx.names.get(c) ?? c).join(', ') || 'không có';
      if (data.amenities) say(LABEL.amenities, names(before.amenities.map((a) => a.amenityCode)), names(data.amenities));
      for (const key of ['images', 'panoramas', 'videos'] as const) if (urlsOf(before, KINDS[key]).join() !== (media[key] ?? []).join()) changes.push({ label: LABEL[key], from: `${urlsOf(before, KINDS[key]).length} liên kết`, to: `${media[key]!.length} liên kết` });
      return changes.length ? done('update', { ...shown, id: before.id, data, before, warnings }) : done('same', shown);
    }
    const key = homeKey(shown);
    const where = ctx.taken.get(key);
    if (where) { problems.push(`Đã có căn cùng tên ở ${data.city} ${where}. Muốn sửa căn đó thì điền Mã căn.`); return done('skip', shown); }
    ctx.taken.set(key, `tại dòng ${line} của tệp này`);
    return done('create', { ...shown, hostId: host!.id, data, warnings });
  }
}
