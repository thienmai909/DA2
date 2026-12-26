import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Query, StreamableFile, UploadedFile, UseFilters, UseInterceptors } from '@nestjs/common';
import { OmitType } from '@nestjs/mapped-types';
import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsInt, IsOptional, IsString, IsUUID, Length, Matches, Max, MaxLength, Min } from 'class-validator';
import { type CurrentUser, Roles, User } from '../auth/auth.guard.js';
import { today, formatDate } from '../common/dates.js';
import { IdPipe } from '../common/id.pipe.js';
import { PropertyDto } from '../properties/properties.dto.js';
import { PropertiesModule } from '../properties/properties.module.js';
import { PropertiesService } from '../properties/properties.service.js';
import { AdminService, type HomeQuery } from './admin.service.js';
import { ImportService } from './import.service.js';
import { OneFile, TooLargeFilter, type Upload, UploadsController } from './uploads.js';

const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.normalize('NFC').replace(/\s+/g, ' ').trim() : value);
const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const SHEET_LIMIT = 5 * 1024 * 1024;

export class HomesDto implements HomeQuery {
  @IsOptional() @IsString() @MaxLength(100) q?: string;
  @IsOptional() @IsIn(['PENDING', 'APPROVED', 'REJECTED', 'HIDDEN']) status?: 'PENDING' | 'APPROVED' | 'REJECTED' | 'HIDDEN';
  @IsOptional() @IsString() @MaxLength(60) city?: string;
  @IsOptional() @IsIn(['HOMESTAY', 'VILLA']) type?: 'HOMESTAY' | 'VILLA';
  @IsOptional() @IsIn(['1']) issue?: string;
  @IsOptional() @IsIn(['0', '1']) sample?: string;
  @IsOptional() @IsIn(['new', 'edited', 'title', 'cheap', 'dear', 'rating']) sort?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10_000) page?: number;
}
export class AdminPropertyDto extends PropertyDto {
  @IsUUID(undefined, { message: 'Chưa chọn chủ nhà' }) hostId: string;
  @IsBoolean() publish: boolean;
}
export class SampleDto { @IsBoolean() visible: boolean; }
export class HostDto {
  @Transform(lower) @IsEmail({}, { message: 'Email không hợp lệ' }) email: string;
  @Transform(trim) @IsString() @Length(2, 80, { message: 'Họ tên cần từ 2 tới 80 ký tự' }) fullName: string;
  @IsOptional() @Matches(/^0\d{9}$/, { message: 'Số điện thoại gồm 10 số, bắt đầu bằng 0' }) phone?: string;
  @IsString() @Length(8, 200, { message: 'Mật khẩu cần từ 8 ký tự' }) password: string;
}
export class HostEditDto extends OmitType(HostDto, ['password', 'phone']) {
  @IsOptional() @Matches(/^0\d{9}$/, { message: 'Số điện thoại gồm 10 số, bắt đầu bằng 0' }) phone?: string | null;
}
export class AmenityEditDto {
  @Transform(trim) @IsString() @Length(2, 40, { message: 'Tên tiện ích cần từ 2 tới 40 ký tự' }) name: string;
  @Transform(trim) @IsString() @Length(2, 40, { message: 'Tên nhóm cần từ 2 tới 40 ký tự' }) group: string;
}
export class AmenityDto extends AmenityEditDto {
  @IsOptional() @Matches(/^[a-z][a-z0-9_]{1,39}$/, { message: 'Mã gồm chữ thường không dấu, số và gạch dưới, bắt đầu bằng chữ' }) code?: string;
}
const flag = ({ value }: { value: unknown }) => (value === 'true' ? true : value === 'false' ? false : value);
export class CommitDto {
  @Matches(/^[\da-f]{64}$/) digest: string;
  @Transform(flag) @IsBoolean() skipErrors: boolean;
  @Transform(flag) @IsBoolean() publish: boolean;
}

@Roles('ADMIN')
@Controller('admin')
export class AdminController {
  constructor(private admin: AdminService, private properties: PropertiesService, private imports: ImportService) {}

  @Get('overview') overview() { return this.admin.overview(); }

  @Get('properties') homes(@Query() query: HomesDto) { return this.admin.homes(query); }
  @Post('properties') async create(@User() user: CurrentUser, @Body() { hostId, publish, ...dto }: AdminPropertyDto) {
    if (!(await this.admin.hosts()).some((h) => h.id === hostId && h.active)) throw new BadRequestException('Chủ nhà không tồn tại hoặc đang bị khóa');
    return this.properties.create(hostId, dto, { status: publish ? 'APPROVED' : 'PENDING', by: user.id });
  }
  @Post('sample') @HttpCode(200) sample(@User() user: CurrentUser, @Body() { visible }: SampleDto) { return this.admin.sample(user.id, visible); }

  @Get('hosts') hosts() { return this.admin.hosts(); }
  @Post('hosts') addHost(@User() user: CurrentUser, @Body() dto: HostDto) { return this.admin.addHost(user.id, dto); }
  @Patch('hosts/:id') editHost(@User() user: CurrentUser, @Param('id', IdPipe) id: string, @Body() dto: HostEditDto) { return this.admin.editHost(user.id, id, dto); }
  @Delete('hosts/:id') @HttpCode(204) removeHost(@User() user: CurrentUser, @Param('id', IdPipe) id: string) { return this.admin.removeHost(user.id, id); }

  @Get('amenities') amenities() { return this.admin.amenities(); }
  @Post('amenities') addAmenity(@User() user: CurrentUser, @Body() dto: AmenityDto) { return this.admin.addAmenity(user.id, dto); }
  @Patch('amenities/:code') editAmenity(@User() user: CurrentUser, @Param('code') code: string, @Body() dto: AmenityEditDto) { return this.admin.editAmenity(user.id, code, dto); }
  @Delete('amenities/:code') @HttpCode(204) removeAmenity(@User() user: CurrentUser, @Param('code') code: string) { return this.admin.removeAmenity(user.id, code); }

  @Get('rules/health') health() { return this.admin.health(); }

  @Get('import/template') async template() { return new StreamableFile(await this.imports.template(), { type: XLSX, disposition: 'attachment; filename="mau-nhap-can-nha.xlsx"' }); }
  @Get('import/export') async export() { return new StreamableFile(await this.imports.export(), { type: XLSX, disposition: `attachment; filename="can-nha-${formatDate(today())}.xlsx"` }); }
  @Post('import/preview') @HttpCode(200) @UseInterceptors(OneFile(SHEET_LIMIT)) @UseFilters(TooLargeFilter)
  preview(@UploadedFile() file?: Upload) { return this.imports.preview(this.need(file)); }
  @Post('import/commit') @HttpCode(200) @UseInterceptors(OneFile(SHEET_LIMIT)) @UseFilters(TooLargeFilter)
  commit(@User() user: CurrentUser, @Body() dto: CommitDto, @UploadedFile() file?: Upload) { return this.imports.commit(user.id, this.need(file), Buffer.from(file!.originalname, 'latin1').toString('utf8'), dto); }

  private need(file?: Upload) {
    if (!file?.size) throw new BadRequestException('Chưa chọn tệp');
    return file.buffer;
  }
}

@Module({ imports: [PropertiesModule], controllers: [AdminController, UploadsController], providers: [AdminService, ImportService] })
export class AdminModule {}
