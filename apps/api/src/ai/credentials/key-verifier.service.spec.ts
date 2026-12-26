import { AiAdapter } from '@prisma/client';
import { HostResolver } from './host-resolver';
import { KeyVerifierService } from './key-verifier.service';
import { ProviderHttp } from './provider-http';

const KEY = 'test-key-1234567890';

function setup(response: { status: number; body?: string } | Error) {
  const get = jest.fn(async (_url: URL, _headers: Record<string, string>) => {
    if (response instanceof Error) throw response;
    return { body: '', ...response };
  });
  const hosts = new HostResolver();
  hosts.resolve = async () => [{ address: '8.8.8.8', family: 4 }];
  const verifier = new KeyVerifierService(
    { get } as unknown as ProviderHttp,
    hosts,
  );
  return { verifier, get };
}

describe('KeyVerifierService', () => {
  it.each<[AiAdapter, string, string, Record<string, string>]>([
    [
      'OPENAI',
      'https://api.example.com/v1',
      'https://api.example.com/v1/models',
      { authorization: `Bearer ${KEY}` },
    ],
    [
      'OPENAI_COMPATIBLE',
      'https://llm.example.com',
      'https://llm.example.com/models',
      { authorization: `Bearer ${KEY}` },
    ],
    [
      'ANTHROPIC',
      'https://api.example.com',
      'https://api.example.com/v1/models',
      { 'x-api-key': KEY, 'anthropic-version': '2023-06-01' },
    ],
    [
      'GOOGLE',
      'https://api.example.com',
      'https://api.example.com/v1beta/models',
      { 'x-goog-api-key': KEY },
    ],
  ])('calls the %s list-models endpoint', async (adapter, base, url, auth) => {
    const { verifier, get } = setup({ status: 200 });

    await expect(verifier.check(adapter, base, KEY)).resolves.toEqual({
      outcome: 'ok',
      httpStatus: 200,
    });
    expect(get.mock.calls[0][0].href).toBe(url);
    expect(get.mock.calls[0][1]).toEqual(auth);
  });

  it('checks an OpenRouter key at /key, not its public model list', async () => {
    const { verifier, get } = setup({ status: 200 });

    await verifier.check(
      'OPENAI_COMPATIBLE',
      'https://openrouter.ai/api/v1',
      KEY,
      'openrouter',
    );

    expect(get.mock.calls[0][0].href).toBe('https://openrouter.ai/api/v1/key');
  });

  it.each<[AiAdapter, number, string, string, string]>([
    ['OPENAI', 401, '', 'invalid_key', 'AUTH'],
    ['ANTHROPIC', 403, '', 'invalid_key', 'AUTH'],
    ['GOOGLE', 400, '"reason":"API_KEY_INVALID"', 'invalid_key', 'AUTH'],
    ['GOOGLE', 400, 'something else', 'unavailable', 'BAD_REQUEST'],
    ['OPENAI', 302, '', 'unavailable', 'BAD_REQUEST'],
    ['OPENAI', 429, '', 'unavailable', 'RATE_LIMIT'],
    ['OPENAI', 503, '', 'unavailable', 'PROVIDER_ERROR'],
  ])('%s HTTP %i is %s', async (adapter, status, body, outcome, errorType) => {
    const { verifier } = setup({ status, body });

    await expect(
      verifier.check(adapter, 'https://api.example.com', KEY),
    ).resolves.toMatchObject({ outcome, errorType, httpStatus: status });
  });

  it('reports a timeout without blaming the key', async () => {
    const error = Object.assign(new Error('aborted'), { name: 'AbortError' });
    const { verifier } = setup(error);

    await expect(
      verifier.check('OPENAI', 'https://api.example.com', KEY),
    ).resolves.toMatchObject({ outcome: 'unavailable', errorType: 'TIMEOUT' });
  });

  it('never sends the key to an unsafe URL', async () => {
    const { verifier, get } = setup({ status: 200 });

    await expect(
      verifier.check('OPENAI_COMPATIBLE', 'https://169.254.169.254', KEY),
    ).resolves.toMatchObject({ outcome: 'unsafe_url' });
    expect(get).not.toHaveBeenCalled();
  });
});
