import { generateToken, hashToken, readBearerToken } from './token-secret';

describe('generateToken', () => {
  it('has the prefix, then 32 random bytes', () => {
    const { token } = generateToken();

    expect(token).toMatch(/^ero_[\w-]{43}$/);
    expect(Buffer.from(token.slice(4), 'base64url')).toHaveLength(32);
    expect(generateToken().token).not.toBe(token);
  });

  it('returns the hash and last 4 characters to store', () => {
    const { token, tokenHash, last4 } = generateToken();

    expect(tokenHash).toBe(hashToken(token));
    expect(tokenHash).toMatch(/^[0-9a-f]{64}$/);
    expect(token.endsWith(last4)).toBe(true);
    expect(last4).toHaveLength(4);
  });
});

describe('readBearerToken', () => {
  it.each(['Bearer ero_abc', 'bearer ero_abc', 'Bearer  ero_abc'])(
    'reads %j',
    (header) => expect(readBearerToken(header)).toBe('ero_abc'),
  );

  it.each([
    undefined,
    '',
    'Bearer',
    'ero_abc',
    'Basic ero_abc',
    'Bearer other_abc',
    'Bearer ero_abc extra',
  ])('ignores %j', (header) => expect(readBearerToken(header)).toBeNull());
});
