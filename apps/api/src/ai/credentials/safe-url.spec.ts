import {
  assertSafeUrl,
  isPublicAddress,
  publicOnlyLookup,
  ResolveHost,
  UnsafeUrlError,
} from './safe-url';

const resolvesTo =
  (...addresses: string[]): ResolveHost =>
  async () =>
    addresses.map((address) => ({
      address,
      family: address.includes(':') ? 6 : 4,
    }));

describe('isPublicAddress', () => {
  it.each(['8.8.8.8', '104.18.6.192', '2606:4700::6812:6c0'])(
    'allows %s',
    (address) => expect(isPublicAddress(address)).toBe(true),
  );

  it.each([
    '0.0.0.0',
    '10.1.2.3',
    '100.100.100.200',
    '127.0.0.1',
    '169.254.169.254',
    '172.31.0.1',
    '192.168.1.1',
    '168.63.129.16',
    '224.0.0.1',
    '::',
    '::1',
    '::ffff:127.0.0.1',
    'fe80::1',
    'fd00:ec2::254',
    '64:ff9b::a9fe:a9fe',
    '2002:a9fe:a9fe::1',
    'not-an-address',
  ])('blocks %s', (address) => expect(isPublicAddress(address)).toBe(false));
});

describe('assertSafeUrl', () => {
  const publicHost = resolvesTo('8.8.8.8');

  it('accepts an https URL on a public host', async () => {
    const url = await assertSafeUrl('https://llm.example.com/v1', publicHost);
    expect(url.href).toBe('https://llm.example.com/v1');
  });

  it.each([
    'http://llm.example.com',
    'ftp://llm.example.com',
    'not a url',
    'https://user:pass@llm.example.com',
    'https://llm.example.com/v1?x=1',
    'https://127.0.0.1',
    'https://2130706433',
    'https://[::1]:8080',
    'https://169.254.169.254',
  ])('rejects %s', async (value) => {
    await expect(assertSafeUrl(value, publicHost)).rejects.toThrow(
      UnsafeUrlError,
    );
  });

  it('rejects a host if any of its addresses is private', async () => {
    await expect(
      assertSafeUrl('https://a.example', resolvesTo('8.8.8.8', '10.0.0.1')),
    ).rejects.toThrow(UnsafeUrlError);
  });
});

describe('publicOnlyLookup', () => {
  // The answer can change between the URL check and the connection.
  it('refuses a private address at connect time', (done) => {
    publicOnlyLookup(resolvesTo('127.0.0.1'))('a.example', {}, (error) => {
      expect(error).toBeInstanceOf(UnsafeUrlError);
      done();
    });
  });
});
