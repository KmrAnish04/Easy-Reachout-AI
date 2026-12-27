import { ExecutionContext, HttpException, Logger } from '@nestjs/common';
import { AccessTokenGuard } from './access-token.guard';
import { AccessTokensService } from './access-tokens.service';
import { REJECTED_PER_MINUTE, RejectedCalls } from './rejected-calls';
import { generateToken } from './token-secret';

describe('AccessTokenGuard limit on bad tokens', () => {
  const GOOD = generateToken().token;
  const BAD = generateToken().token;
  const authenticate = jest.fn((token: string) =>
    Promise.resolve(token === GOOD ? { tokenId: 'token1' } : null),
  );
  let guard: AccessTokenGuard;

  beforeEach(() => {
    jest.useFakeTimers();
    jest.spyOn(Logger.prototype, 'warn').mockImplementation();
    authenticate.mockClear();
    guard = new AccessTokenGuard(
      { authenticate } as unknown as AccessTokensService,
      new RejectedCalls(),
    );
  });
  afterEach(() => {
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  /** Gives 200 or the status of the error. */
  const call = async (token: string, ip = '203.0.113.1') => {
    const http = {
      getRequest: () => ({ ip, headers: { authorization: `Bearer ${token}` } }),
      getResponse: () => ({ setHeader: jest.fn() }),
    };
    try {
      await guard.canActivate({
        switchToHttp: () => http,
      } as unknown as ExecutionContext);
      return 200;
    } catch (error) {
      return (error as HttpException).getStatus();
    }
  };
  const useUp = async () => {
    for (let i = 0; i < REJECTED_PER_MINUTE; i++) {
      expect(await call(BAD)).toBe(401);
    }
  };

  it('stops looking tokens up after too many bad ones, for a minute', async () => {
    await useUp();
    authenticate.mockClear();

    expect(await call(BAD)).toBe(429);
    expect(authenticate).not.toHaveBeenCalled();

    jest.advanceTimersByTime(60 * 1000);
    expect(await call(BAD)).toBe(401);
    expect(await call(GOOD)).toBe(200);
  });

  it('blocks only the address they came from', async () => {
    await useUp();
    expect(await call(GOOD, '203.0.113.2')).toBe(200);
  });

  it('never counts calls with a good token', async () => {
    for (let i = 0; i < REJECTED_PER_MINUTE * 2; i++) await call(GOOD);
    expect(await call(GOOD)).toBe(200);
    expect(await call(BAD)).toBe(401);
  });
});
