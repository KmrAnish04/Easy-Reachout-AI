import { TestingModuleBuilder } from '@nestjs/testing';
import { ThrottlerGuard } from '@nestjs/throttler';
import { LoginThrottlerGuard } from '../src/auth/login-throttler.guard';

/**
 * For suites that register and log in more often than a real user may. The
 * limits themselves are tested in auth-security.e2e-spec.ts.
 */
export function withoutAuthLimits(
  builder: TestingModuleBuilder,
): TestingModuleBuilder {
  const allow = { canActivate: () => true };
  return builder
    .overrideGuard(ThrottlerGuard)
    .useValue(allow)
    .overrideGuard(LoginThrottlerGuard)
    .useValue(allow);
}
