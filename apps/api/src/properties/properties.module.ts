import { BadRequestException, Body, Controller, Delete, Get, HttpCode, Module, Param, Patch, Post, Query } from '@nestjs/common';
import { IdPipe } from '../common/id.pipe.js';
import { readPoint } from '../admin/columns.js';
import { type CurrentUser, Public, Roles, User } from '../auth/auth.guard.js';
import { BlockDto, BulkDto, PointDto, PropertyDto, StatusDto, UpdatePropertyDto } from './properties.dto.js';
import { PropertiesService } from './properties.service.js';

const Id = () => Param('id', IdPipe);

@Controller()
export class PropertiesController {
  constructor(private properties: PropertiesService) {}

  @Public() @Get('amenities')
  amenities() { return this.properties.amenities(); }

  @Roles('HOST', 'ADMIN') @Get('home-form')
  form() { return this.properties.form(); }
  /** Đọc tọa độ dán từ Google Maps, dùng chung cách đọc với tệp Excel */
  @Roles('HOST', 'ADMIN') @HttpCode(200) @Post('home-form/point')
  point(@Body() { text }: PointDto) {
    const point = readPoint(text);
    if (typeof point === 'string') throw new BadRequestException(point);
    return point;
  }

  @Public() @Get('properties/:id')
  get(@Id() id: string, @User() user?: CurrentUser) { return this.properties.get(id, user); }

  @Public() @Get('properties/:id/calendar')
  calendar(@Id() id: string, @Query('from') from?: string, @Query('to') to?: string) { return this.properties.calendar(id, from, to); }

  @Public() @Get('properties/:id/quote')
  quote(@Id() id: string, @Query('checkIn') checkIn = '', @Query('checkOut') checkOut = '') { return this.properties.quote(id, checkIn, checkOut); }

  @Roles('HOST') @Get('host/properties')
  mine(@User() user: CurrentUser) { return this.properties.mine(user.id); }

  @Roles('HOST') @Post('properties')
  create(@User() user: CurrentUser, @Body() dto: PropertyDto) { return this.properties.create(user.id, dto); }

  @Roles('HOST', 'ADMIN') @Patch('properties/:id')
  update(@Id() id: string, @User() user: CurrentUser, @Body() dto: UpdatePropertyDto) { return this.properties.update(id, user, dto); }

  @Roles('HOST', 'ADMIN') @Get('properties/:id/blocks')
  blocks(@Id() id: string, @User() user: CurrentUser) { return this.properties.blocks(id, user); }

  @Roles('HOST', 'ADMIN') @Post('properties/:id/blocks')
  block(@Id() id: string, @User() user: CurrentUser, @Body() dto: BlockDto) { return this.properties.block(id, user, dto); }

  @Roles('HOST', 'ADMIN') @Delete('properties/:id/blocks/:blockId') @HttpCode(204)
  unblock(@Id() id: string, @Param('blockId', IdPipe) blockId: string, @User() user: CurrentUser) { return this.properties.unblock(id, blockId, user); }

  @Roles('ADMIN') @Patch('admin/properties/:id/status')
  setStatus(@Id() id: string, @User() user: CurrentUser, @Body() dto: StatusDto) { return this.properties.setStatus(user.id, id, dto.status); }

  /** Duyệt, ẩn, hiện hoặc xóa hẳn nhiều căn trong một lần */
  @Roles('ADMIN') @Post('admin/properties/bulk') @HttpCode(200)
  bulk(@User() user: CurrentUser, @Body() dto: BulkDto) { return this.properties.bulk(user.id, dto.ids, dto.action); }
}

@Module({ controllers: [PropertiesController], providers: [PropertiesService], exports: [PropertiesService] })
export class PropertiesModule {}
