import { type CanActivate, createParamDecorator, type ExecutionContext, ForbiddenException, Injectable, SetMetadata, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { Request } from 'express';
import { PrismaService } from '../common/prisma.service.js';
import type { Role } from '../generated/prisma/enums.js';

export const COOKIE = 'session';
export interface CurrentUser {
  id: string;
  email: string;
  fullName: string;
  role: Role;
}
type AuthedRequest = Request & { user?: CurrentUser };

/** Mọi API đều cần đăng nhập, trừ khi gắn @Public(). */
export const Public = () => SetMetadata('public', true);
export const Roles = (...roles: Role[]) => SetMetadata('roles', roles);
export const User = createParamDecorator((_: unknown, ctx: ExecutionContext) => ctx.switchToHttp().getRequest<AuthedRequest>().user);

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(private reflector: Reflector, private jwt: JwtService, private db: PrismaService) {}

  async canActivate(ctx: ExecutionContext) {
    const targets = [ctx.getHandler(), ctx.getClass()];
    const isPublic = this.reflector.getAllAndOverride<boolean>('public', targets);
    const req = ctx.switchToHttp().getRequest<AuthedRequest>();
    req.user = await this.load(req);
    if (isPublic) return true;
    if (!req.user) throw new UnauthorizedException('Bạn cần đăng nhập');
    const roles = this.reflector.getAllAndOverride<Role[]>('roles', targets);
    if (roles && !roles.includes(req.user.role)) throw new ForbiddenException('Bạn không có quyền thực hiện thao tác này');
    return true;
  }

  /** Đọc lại tài khoản từ CSDL để việc khóa hay đổi quyền có hiệu lực ngay. */
  private async load(req: Request): Promise<CurrentUser | undefined> {
    const header = req.headers.authorization;
    const token = header?.startsWith('Bearer ') ? header.slice(7) : (req.cookies as Record<string, string> | undefined)?.[COOKIE];
    if (!token) return undefined;
    let id: string;
    try {
      id = (await this.jwt.verifyAsync<{ sub: string }>(token)).sub;
    } catch {
      return undefined;
    }
    const user = await this.db.user.findFirst({ where: { id, active: true }, select: { id: true, email: true, fullName: true, role: true } });
    return user ?? undefined;
  }
}
