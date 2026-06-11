import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { PricingRolesGuard } from './pricing-roles.guard';
import { Role } from '../enums/role.enum';
import { ROLES_KEY } from '../decorators/roles.decorator';

describe('PricingRolesGuard', () => {
  let guard: PricingRolesGuard;
  let reflector: Reflector;

  beforeEach(() => {
    reflector = new Reflector();
    guard = new PricingRolesGuard(reflector);
  });

  const createContext = (user?: { role: Role }) =>
    ({
      getHandler: () => ({}),
      getClass: () => ({}),
      switchToHttp: () => ({
        getRequest: () => ({ user }),
      }),
    }) as unknown as ExecutionContext;

  it('allows access when user role matches metadata', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.ANALYST]);

    expect(
      guard.canActivate(
        createContext({ role: Role.ANALYST }),
      ),
    ).toBe(true);
  });

  it('denies access when role is not authorized', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue([Role.ADMIN]);

    expect(() =>
      guard.canActivate(createContext({ role: Role.BORROWER })),
    ).toThrow(ForbiddenException);
  });

  it('allows access when no roles metadata is set', () => {
    jest.spyOn(reflector, 'getAllAndOverride').mockReturnValue(undefined);

    expect(guard.canActivate(createContext({ role: Role.BORROWER }))).toBe(true);
  });
});
