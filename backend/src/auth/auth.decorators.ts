import { createParamDecorator, ExecutionContext, SetMetadata, UnauthorizedException } from '@nestjs/common';
import type { AuthUser, UserRole } from '../common/types';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: UserRole[]) => SetMetadata(ROLES_KEY, roles);

export function isAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const obj = value as Record<string, unknown>;
  return (
    typeof obj.sub === 'string' &&
    (obj.role === 'retailer' || obj.role === 'customer' || obj.role === 'developer') &&
    typeof obj.name === 'string' &&
    typeof obj.phone === 'string'
  );
}

export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): AuthUser => {
    const request = ctx.switchToHttp().getRequest<Record<string, unknown>>();
    const user = request.user;
    if (!isAuthUser(user)) {
      throw new UnauthorizedException('Authenticated user missing from request');
    }
    return user;
  },
);
