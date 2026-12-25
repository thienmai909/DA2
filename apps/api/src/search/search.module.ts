import { BadRequestException, Body, ConflictException, Controller, Delete, Get, HttpCode, Module, NotFoundException, Param, ParseUUIDPipe, Post, Put } from '@nestjs/common';
import { IsArray, IsBoolean, IsIn, IsInt, IsObject, IsString, Length, Matches, Max, Min } from 'class-validator';
import { type CurrentUser, Public, Roles, User } from '../auth/auth.guard.js';
import { isDuplicate } from '../common/db-errors.js';
import { PrismaService } from '../common/prisma.service.js';
import type { Prisma } from '../generated/prisma/client.js';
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
  create(@Body() dto: RuleDto) { return this.save(() => this.db.rule.create({ data: this.check(dto) })); }

  @Put(':id')
  async update(@Param('id', ParseUUIDPipe) id: string, @Body() dto: RuleDto) {
    if (!(await this.db.rule.count({ where: { id } }))) throw new NotFoundException('Không tìm thấy luật');
    return this.save(() => this.db.rule.update({ where: { id }, data: this.check(dto) }));
  }

  @Delete(':id') @HttpCode(204)
  async remove(@Param('id', ParseUUIDPipe) id: string) { await this.db.rule.deleteMany({ where: { id } }); }

  private check(dto: RuleDto) {
    const errors = validateRule(dto);
    if (errors.length) throw new BadRequestException(errors);
    return { ...dto, conditions: dto.conditions as Prisma.InputJsonObject, actions: dto.actions as Prisma.InputJsonArray };
  }

  private async save<T>(run: () => Promise<T>) {
    try {
      return await run();
    } catch (e) {
      if (isDuplicate(e)) throw new ConflictException('Mã luật đã tồn tại');
      throw e;
    }
  }
}

@Module({ controllers: [SearchController, RulesController], providers: [SearchService] })
export class SearchModule {}
