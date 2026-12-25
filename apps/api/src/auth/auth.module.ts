import { Body, ConflictException, Controller, Get, HttpCode, Injectable, Module, Post, Res, UnauthorizedException } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { Throttle } from '@nestjs/throttler';
import { Transform } from 'class-transformer';
import { IsEmail, IsIn, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';
import type { Response } from 'express';
import { isDuplicate } from '../common/db-errors.js';
import { env } from '../common/env.js';
import { PrismaService } from '../common/prisma.service.js';
import { AuthGuard, COOKIE, type CurrentUser, Public, User } from './auth.guard.js';
import { hashPassword, verifyPassword } from './password.js';

const SESSION_HOURS = 12;
const trim = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);
const lower = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value);

export class LoginDto {
  @Transform(lower) @IsEmail({}, { message: 'Email không hợp lệ' }) email: string;
  @IsString() @MaxLength(200) password: string;
}
export class RegisterDto extends LoginDto {
  @IsString() @Length(8, 200, { message: 'Mật khẩu cần từ 8 ký tự' }) declare password: string;
  @Transform(trim) @IsString() @Length(2, 80, { message: 'Họ tên cần từ 2 tới 80 ký tự' }) fullName: string;
  @IsOptional() @Matches(/^0\d{9}$/, { message: 'Số điện thoại gồm 10 số, bắt đầu bằng 0' }) phone?: string;
  @IsIn(['GUEST', 'HOST'], { message: 'Vai trò không hợp lệ' }) role: 'GUEST' | 'HOST';
}

@Injectable()
export class AuthService {
  // So sánh với hash giả khi email không tồn tại, để thời gian phản hồi không lộ email nào đã đăng ký.
  private dummy = hashPassword('khong-ai-dung-mat-khau-nay');
  constructor(private db: PrismaService, private jwt: JwtService) {}

  async register({ password, ...data }: RegisterDto) {
    try {
      return await this.db.user.create({ data: { ...data, passwordHash: await hashPassword(password) } });
    } catch (e) {
      if (isDuplicate(e)) throw new ConflictException('Email này đã được đăng ký');
      throw e;
    }
  }

  async login({ email, password }: LoginDto) {
    const user = await this.db.user.findUnique({ where: { email } });
    const ok = await verifyPassword(password, user?.passwordHash ?? (await this.dummy));
    if (!user || !ok || !user.active) throw new UnauthorizedException('Email hoặc mật khẩu không đúng');
    return user;
  }

  token = (id: string) => this.jwt.signAsync({ sub: id });
}

@Controller('auth')
export class AuthController {
  constructor(private auth: AuthService) {}

  @Public() @Throttle({ default: { limit: 10, ttl: 60_000 } }) @Post('register')
  async register(@Body() dto: RegisterDto, @Res({ passthrough: true }) res: Response) {
    return this.open(await this.auth.register(dto), res);
  }

  @Public() @Throttle({ default: { limit: 10, ttl: 60_000 } }) @Post('login') @HttpCode(200)
  async login(@Body() dto: LoginDto, @Res({ passthrough: true }) res: Response) {
    return this.open(await this.auth.login(dto), res);
  }

  @Public() @Post('logout') @HttpCode(204)
  logout(@Res({ passthrough: true }) res: Response) {
    res.clearCookie(COOKIE, { path: '/' });
  }

  @Public() @Get('me')
  me(@User() user?: CurrentUser) {
    return { user: user ?? null };
  }

  private async open(user: CurrentUser, res: Response) {
    res.cookie(COOKIE, await this.auth.token(user.id), { httpOnly: true, sameSite: 'lax', secure: env.production, path: '/', maxAge: SESSION_HOURS * 3_600_000 });
    return { user: { id: user.id, email: user.email, fullName: user.fullName, role: user.role } };
  }
}

@Module({
  imports: [JwtModule.register({ secret: env.jwtSecret, signOptions: { expiresIn: `${SESSION_HOURS}h`, algorithm: 'HS256' }, verifyOptions: { algorithms: ['HS256'] } })],
  controllers: [AuthController],
  providers: [AuthService, { provide: APP_GUARD, useClass: AuthGuard }],
})
export class AuthModule {}
