import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { Public } from './auth/auth.guard.js';
import { AdminModule } from './admin/admin.module.js';
import { AdsModule } from './ads/ads.module.js';
import { AuthModule } from './auth/auth.module.js';
import { BookingsModule } from './bookings/bookings.module.js';
import { CommissionModule } from './commission/commission.module.js';
import { CoreModule } from './common/core.module.js';
import { PrismaService } from './common/prisma.service.js';
import { PaymentsModule } from './payments/payments.module.js';
import { PropertiesModule } from './properties/properties.module.js';
import { ReviewsModule } from './reviews/reviews.module.js';
import { SearchModule } from './search/search.module.js';

@Controller('health')
export class HealthController {
  constructor(private db: PrismaService) {}
  @Public() @Get()
  async check() {
    await this.db.$queryRaw`SELECT 1`;
    return { ok: true };
  }
}

@Module({
  imports: [ThrottlerModule.forRoot([{ limit: 300, ttl: 60_000 }]), ScheduleModule.forRoot(), CoreModule, AuthModule, PropertiesModule, SearchModule, BookingsModule, PaymentsModule, ReviewsModule, CommissionModule, AdsModule, AdminModule],
  controllers: [HealthController],
  providers: [{ provide: APP_GUARD, useClass: ThrottlerGuard }],
})
export class AppModule {}
