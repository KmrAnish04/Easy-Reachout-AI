import { fetch as undiciFetch } from 'undici';
import { HostResolver } from '../credentials/host-resolver';
import { ProviderFetch } from './provider-fetch';

jest.mock('undici', () => ({
  ...jest.requireActual('undici'),
  fetch: jest.fn(jest.requireActual('undici').fetch),
}));
const sent = undiciFetch as unknown as jest.Mock;

describe('ProviderFetch', () => {
  const hosts = new HostResolver();
  const provider = new ProviderFetch(hosts);

  beforeEach(() => {
    sent.mockClear();
    hosts.resolve = async () => [{ address: '8.8.8.8', family: 4 }];
  });
  afterAll(() => provider.onModuleDestroy());

  it.each([
    'http://llm.example.com/v1',
    'https://127.0.0.1/v1',
    'https://169.254.169.254/v1',
    'https://[::1]/v1',
  ])('refuses %s without calling it', async (url) => {
    await expect(provider.fetch(url)).rejects.toThrow('The base URL must');
    expect(sent).not.toHaveBeenCalled();
  });

  it('refuses a host that resolves to a private address', async () => {
    hosts.resolve = async () => [{ address: '10.0.0.1', family: 4 }];
    await expect(provider.fetch('https://a.example/v1')).rejects.toThrow(
      'public address',
    );
    expect(sent).not.toHaveBeenCalled();
  });

  it('checks again when connecting, in case DNS changed its answer', async () => {
    // The agent keeps the resolver it was created with.
    const answers = ['8.8.8.8', '127.0.0.1'];
    const changing = new HostResolver();
    changing.resolve = async () => [{ address: answers.shift()!, family: 4 }];
    const rebound = new ProviderFetch(changing);

    await expect(rebound.fetch('https://a.example/v1')).rejects.toMatchObject({
      cause: { message: 'The base URL must point to a public address' },
    });
    expect(answers).toEqual([]);
    await rebound.onModuleDestroy();
  });

  it('never follows redirects, whatever the SDK asks for', async () => {
    sent.mockResolvedValueOnce('response');
    await provider.fetch('https://a.example/v1', { redirect: 'follow' });
    expect(sent.mock.calls[0][1]).toMatchObject({ redirect: 'error' });
  });
});
