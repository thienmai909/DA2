import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, Module, NotFoundException, Param, Post, Put } from '@nestjs/common';
import { IsArray, IsBoolean, IsIn, IsInt, IsObject, IsString, Length, Matches, Max, Min } from 'class-validator';
import { IdPipe } from '../common/id.pipe.js';
import { type CurrentUser, Public, Roles, User } from '../auth/auth.guard.js';
import { audit } from '../common/audit.js';
import { isDuplicate } from '../common/db-errors.js';
import { PrismaService, type Tx } from '../common/prisma.service.js';
import type { Prisma, Rule } from '../generated/prisma/client.js';
import { infer } from '../knowledge/engine.js';
import { type Action, type ConditionGroup, OPERATORS, PROPERTY_FIELDS } from '../knowledge/types.js';
import { validateRule } from '../knowledge/validate.js';
import { CRITERIA, DERIVED_LABELS, STAY_FACTS } from './criteria.js';
import { NeedsDto, SearchDto } from './search.dto.js';
import { SearchService } from './search.service.js';

export class RuleDto {
  @Matches(/^[A-Z][A-Z0-9_]{1,19}$/, { message: 'Mã luật gồm chữ in hoa, số, gạch dưới, từ 2 tới 20 ký tự' }) code: string;
  @IsString() @Length(3, 120) name: string;
  @IsIn(['INFER', 'HARD', 'SOFT']) kind: 'INFER' | 'HARD' | 'SOFT';
  @IsInt() @Min(0) @Max(1000) salience: number;
  @IsObject() conditions: Record<string, unknown>;
  @IsArray() actions: unknown[];
  @IsBoolean() enabled: boolean;
}

@Controller()
export class SearchController {
  constructor(private service: SearchService) {}

  @Public() @Get('search/criteria')
  catalogue() { return this.service.catalogue(); }

  @Public() @Post('search') @HttpCode(200)
  search(@Body() dto: SearchDto, @User() user?: CurrentUser) { return this.service.search(dto, user?.role === 'ADMIN'); }
}

/** Phần nào của luật đã đổi, viết cho người đọc nhật ký */
const PARTS = { code: 'mã', name: 'tên', kind: 'loại', salience: 'độ ưu tiên', conditions: 'điều kiện', actions: 'kết luận', enabled: 'bật hoặc tắt' } as const;
const content = (r: Rule) => ({ code: r.code, name: r.name, kind: r.kind, salience: r.salience, conditions: r.conditions, actions: r.actions, enabled: r.enabled }) as Prisma.InputJsonObject;

@Roles('ADMIN')
@Controller('admin/rules')
export class RulesController {
  constructor(private db: PrismaService, private search: SearchService) {}

  @Get()
  async list() {
    const rules = await this.db.rule.findMany({ orderBy: [{ salience: 'desc' }, { code: 'asc' }] });
    const inputFacts = [...CRITERIA.map((c) => c.key), ...Object.keys(STAY_FACTS)];
    const known = new Set([...inputFacts, ...rules.flatMap((r) => (r.actions as unknown as Action[]).map((a) => (a.type === 'assert' ? a.fact : '')))]);
    // Báo luật nhắc tới sự kiện không còn ai cung cấp, thường do vừa bỏ một tiêu chí
    const withMissing = rules.map((r) => {
      const { all = [], any = [] } = r.conditions as unknown as ConditionGroup;
      return { ...r, missingFacts: [...new Set([...all, ...any].map((c) => c.fact).filter((f) => !known.has(f)))] };
    });
    // Tên tiếng Việt của sự kiện và giá trị, để trang quản trị đọc luật thành câu
    const labels = { ...DERIVED_LABELS, ...Object.fromEntries(CRITERIA.map((c) => [c.key, c.label])) };
    const values = Object.fromEntries([...CRITERIA.flatMap((c) => ('options' in c && Array.isArray(c.options) ? c.options.map((o) => [o.value, o.label]) : [])), ...(await this.db.amenity.findMany()).map((a) => [a.code, a.name])]) as Record<string, string>;
    return { rules: withMissing, vocabulary: { inputFacts, fields: PROPERTY_FIELDS, operators: OPERATORS, labels, values } };
  }

  /** Chạy thử suy diễn mà không tìm kiếm, để admin xem luật nào được kích hoạt. */
  @Post('simulate') @HttpCode(200)
  async simulate(@Body() dto: NeedsDto) { return infer(await this.search.activeRules(), this.search.prepare(dto).facts); }

  @Post()
  create(@Body() dto: RuleDto, @User() user: CurrentUser) {
    const data = this.check(dto);
    return this.save(async (tx) => {
      const rule = await tx.rule.create({ data });
      await audit(tx, user.id, 'rule.save', `${rule.code} ${rule.name}`, { changed: 'thêm mới', after: content(rule) });
      return rule;
    });
  }

  @Put(':id')
  update(@Param('id', IdPipe) id: string, @Body() dto: RuleDto, @User() user: CurrentUser) {
    const data = this.check(dto);
    return this.save(async (tx) => {
      const old = await tx.rule.findUnique({ where: { id } });
      if (!old) throw new NotFoundException('Không tìm thấy luật');
      const rule = await tx.rule.update({ where: { id }, data });
      const changed = Object.entries(PARTS).filter(([k]) => JSON.stringify(old[k as keyof typeof PARTS]) !== JSON.stringify(rule[k as keyof typeof PARTS])).map(([, label]) => label);
      if (changed.length) await audit(tx, user.id, 'rule.save', `${rule.code} ${rule.name}`, { changed: changed.join(', '), before: content(old), after: content(rule) });
      return rule;
    });
  }

  @Delete(':id') @HttpCode(204)
  async remove(@Param('id', IdPipe) id: string, @User() user: CurrentUser) {
    await this.db.$transaction(async (tx) => {
      const old = await tx.rule.findUnique({ where: { id } });
      if (!old) return;
      await tx.rule.delete({ where: { id } });
      // Giữ nguyên nội dung luật trong nhật ký để có thể tạo lại khi xóa nhầm
      await audit(tx, user.id, 'rule.delete', `${old.code} ${old.name}`, { before: content(old) });
    });
  }

  private check(dto: RuleDto) {
    const errors = validateRule(dto);
    if (errors.length) throw new BadRequestException(errors);
    return { ...dto, conditions: dto.conditions as Prisma.InputJsonObject, actions: dto.actions as Prisma.InputJsonArray };
  }

  private async save<T>(run: (tx: Tx) => Promise<T>) {
    try {
      return await this.db.$transaction(run);
    } catch (e) {
      if (isDuplicate(e)) throw new ConflictException('Mã luật đã tồn tại');
      throw e;
    }
  }
}

@Module({ controllers: [SearchController, RulesController], providers: [SearchService] })
export class SearchModule {}
