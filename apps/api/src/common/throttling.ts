import { minutes, ThrottlerModuleOptions } from '@nestjs/throttler';

/**
 * Nothing is limited until a route uses a throttler guard. This is what such a
 * route gets unless it sets its own numbers with `@Throttle` or in its guard.
 * Counts are kept in memory: per API instance, reset on restart.
 */
export const throttling: ThrottlerModuleOptions = {
  throttlers: [{ limit: 10, ttl: minutes(60) }],
  errorMessage: (_context, { timeToBlockExpire }) => {
    const wait = Math.max(1, Math.ceil(timeToBlockExpire / 60));
    return `Too many attempts. Please try again in ${wait} ${
      wait === 1 ? 'minute' : 'minutes'
    }.`;
  },
};
