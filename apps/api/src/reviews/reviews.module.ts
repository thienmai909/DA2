import { Body, ConflictException, Controller, Get, Injectable, Module, NotFoundException, Param, Post, Put } from '@nestjs/common';
import { IsInt, IsString, Length, Max, Min } from 'class-validator';
import { IdPipe } from '../common/id.pipe.js';
import { type CurrentUser, Public, Roles, User } from '../auth/auth.guard.js';
import { isDuplicate } from '../common/db-errors.js';
import { PrismaService } from '../common/prisma.service.js';

export class ReviewDto {
  @IsInt() @Min(1) @Max(5) rating: number;
  @IsString() @Length(10, 2000, { message: 'Nhận xét cần từ 10 tới 2000 ký tự' }) comment: string;
}
export class ReplyDto {
  @IsString() @Length(2, 1000) reply: string;
}

@Injectable()
export class ReviewsService {
  constructor(private db: PrismaService) {}

  list(propertyId: string) {
    return this.db.review.findMany({ where: { propertyId, property: { status: 'APPROVED' } }, orderBy: { createdAt: 'desc' }, take: 50, select: { id: true, rating: true, comment: true, hostReply: true, createdAt: true, guest: { select: { fullName: true } } } });
  }

  /** Chỉ khách của đơn đã hoàn thành mới được đánh giá, mỗi đơn một lần. */
  async create(bookingId: string, user: CurrentUser, dto: ReviewDto) {
    const b = await this.db.booking.findFirst({ where: { id: bookingId, guestId: user.id } });
    if (!b) throw new NotFoundException('Không tìm thấy đơn');
    if (b.status !== 'COMPLETED') throw new ConflictException('Chỉ đánh giá được sau khi hoàn thành kỳ nghỉ');
    try {
      return await this.db.$transaction(async (tx) => {
        // Khóa dòng căn nhà để hai đánh giá đồng thời không tính sai điểm trung bình
        await tx.$queryRaw`SELECT id FROM "Property" WHERE id = ${b.propertyId} FOR UPDATE`;
        const review = await tx.review.create({ data: { bookingId, propertyId: b.propertyId, guestId: user.id, ...dto } });
        const stats = await tx.review.aggregate({ where: { propertyId: b.propertyId }, _avg: { rating: true }, _count: true });
        await tx.property.update({ where: { id: b.propertyId }, data: { ratingAvg: stats._avg.rating ?? 0, ratingCount: stats._count } });
        return { id: review.id };
      });
    } catch (e) {
      if (isDuplicate(e)) throw new ConflictException('Bạn đã đánh giá đơn này');
      throw e;
    }
  }

  async reply(id: string, user: CurrentUser, hostReply: string) {
    const { count } = await this.db.review.updateMany({ where: { id, property: { hostId: user.id } }, data: { hostReply } });
    if (!count) throw new NotFoundException('Không tìm thấy đánh giá');
    return { id };
  }
}

@Controller()
export class ReviewsController {
  constructor(private reviews: ReviewsService) {}

  @Public() @Get('properties/:id/reviews')
  list(@Param('id', IdPipe) id: string) { return this.reviews.list(id); }

  @Post('bookings/:id/review')
  create(@Param('id', IdPipe) id: string, @User() user: CurrentUser, @Body() dto: ReviewDto) { return this.reviews.create(id, user, dto); }

  @Roles('HOST') @Put('reviews/:id/reply')
  reply(@Param('id', IdPipe) id: string, @User() user: CurrentUser, @Body() dto: ReplyDto) { return this.reviews.reply(id, user, dto.reply); }
}

@Module({ controllers: [ReviewsController], providers: [ReviewsService] })
export class ReviewsModule {}
