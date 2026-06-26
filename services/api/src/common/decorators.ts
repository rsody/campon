import {
  createParamDecorator,
  ExecutionContext,
  SetMetadata,
} from '@nestjs/common';
import type { Role } from '@campon/shared';

export const ROLES_KEY = 'roles';
/** 컨트롤러/핸들러에 허용 역할 지정. 비우면 인증만 요구. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

export const PUBLIC_KEY = 'isPublic';
/** 인증 없이 접근 허용. */
export const Public = () => SetMetadata(PUBLIC_KEY, true);

export interface AuthPrincipal {
  sub: string;
  kind: 'member' | 'user';
  role: Role;
  tenantId?: string | null;
  email?: string;
}

/** req.user 주입(JwtAuthGuard가 채움). */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthPrincipal => {
    const req = ctx.switchToHttp().getRequest();
    return req.user;
  },
);
