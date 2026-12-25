import { Body, Controller, Get, HttpCode, Module, Param, Post } from '@nestjs/common';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, Max, MaxLength, Min } from 'class-validator';
import { IdPipe } from '../common/id.pipe.js';
import { type CurrentUser, Roles, User } from '../auth/auth.guard.js';
import { BookingsService } from './bookings.service.js';
import { type Action, ACTIONS } from './state-machine.js';

export class CreateBookingDto {
  @IsUUID() propertyId: string;
  @IsString() checkIn: string;
  @IsString() checkOut: string;
  @IsInt() @Min(1) @Max(60) guests: number;
  @IsOptional() @IsString() @MaxLength(500) note?: string;
}
export class ActionDto {
  @IsIn(ACTIONS) action: Action;
  @IsOptional() @IsString() @MaxLength(300) reason?: string;
}

@Controller()
export class BookingsController {
  constructor(private bookings: BookingsService) {}

  @Post('bookings')
  create(@User() user: CurrentUser, @Body() dto: CreateBookingDto) { return this.bookings.create(user, dto); }

  @Get('bookings')
  mine(@User() user: CurrentUser) { return this.bookings.list(user, 'mine'); }

  @Roles('HOST') @Get('host/bookings')
  host(@User() user: CurrentUser) { return this.bookings.list(user, 'host'); }

  @Roles('ADMIN') @Get('admin/bookings')
  all(@User() user: CurrentUser) { return this.bookings.list(user, 'all'); }

  @Get('bookings/:id')
  get(@Param('id', IdPipe) id: string, @User() user: CurrentUser) { return this.bookings.get(id, user); }

  @Post('bookings/:id/actions') @HttpCode(200)
  act(@Param('id', IdPipe) id: string, @User() user: CurrentUser, @Body() dto: ActionDto) { return this.bookings.act(id, user, dto.action, dto.reason ?? ''); }
}

@Module({ controllers: [BookingsController], providers: [BookingsService], exports: [BookingsService] })
export class BookingsModule {}
