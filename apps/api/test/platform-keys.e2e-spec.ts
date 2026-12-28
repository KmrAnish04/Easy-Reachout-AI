import { ConfigService } from '@nestjs/config';
import { Environment } from '../src/config/env.validation';
import { AiCatalogRepository } from '../src/ai/catalog/ai-catalog.repository';
import { AiCredentialsRepository } from '../src/ai/credentials/ai-credentials.repository';
import { KeyCheckService } from '../src/ai/credentials/key-check.service';
import { KeyVerifierService } from '../src/ai/credentials/key-verifier.service';
import { KeyVaultService } from '../src/ai/crypto/key-vault.service';
import {
  PlatformKeyError,
  PlatformKeysService,
} from '../src/ai/platform-keys/platform-keys.service';
import { AiRequestsRepository } from '../src/ai/requests/ai-requests.repository';
import { PrismaService } from '../src/prisma/prisma.service';

const KEY_A = 'sk-test-platform-key-a-00000000aaaa';
const KEY_B = 'sk-test-platform-key-b-00000000bbbb';

// Uses the real database, so the one-active-key rules are tested too.
describe('platform keys (e2e)', () => {
  const prisma = new PrismaService();
  let rejected: string[] = [];
  // A mocked provider: it accepts every key that isn't in `rejected`.
  const http = {
    get: async (_url: URL, headers: Record<string, string>) => {
      const key = headers.authorization.replace('Bearer ', '');
      return { status: rejected.includes(key) ? 401 : 200, body: '' };
    },
  };
  const hosts = { resolve: async () => [{ address: '8.8.8.8', family: 4 }] };
  const vault = new KeyVaultService(new ConfigService<Environment, true>());
  const credentials = new AiCredentialsRepository(prisma);
  const service = new PlatformKeysService(
    credentials,
    new AiCatalogRepository(prisma),
    vault,
    new KeyCheckService(
      new AiRequestsRepository(prisma),
      new KeyVerifierService(http as never, hosts),
    ),
  );

  async function clear() {
    await prisma.aiRequest.deleteMany({ where: { payer: 'PLATFORM' } });
    await prisma.aiCredential.deleteMany({ where: { ownerType: 'PLATFORM' } });
  }
  const activeIds = async () =>
    (await service.list()).filter((k) => k.isActive).map((k) => k.id);

  beforeEach(async () => {
    rejected = [];
    await clear();
  });
  afterAll(async () => {
    await clear();
    await prisma.$disconnect();
  });

  it('adds a key without activating it unless asked', async () => {
    const a = await service.add('openai', KEY_A);
    expect(a).toMatchObject({ isActive: false, last4: 'aaaa', userId: null });
    expect(await activeIds()).toEqual([]);

    const b = await service.add('openai', KEY_B, { activate: true });
    expect(await activeIds()).toEqual([b.id]);
  });

  it('links the key to the check that accepted it', async () => {
    const { id } = await service.add('openai', KEY_A);
    expect(
      await prisma.aiRequest.findMany({ where: { payer: 'PLATFORM' } }),
    ).toMatchObject([{ credentialId: id, status: 'SUCCEEDED' }]);
  });

  it('saves nothing when the key cannot be linked to its check', async () => {
    const key = {
      providerId: 'openai',
      label: 'x',
      baseUrl: null,
      last4: 'aaaa',
      ...vault.encrypt(KEY_A),
    };
    await expect(
      credentials.createForPlatform(key, 'no-such-check'),
    ).rejects.toThrow();
    expect(await service.list()).toEqual([]);
  });

  it('does not save a rejected key or log it against a user', async () => {
    rejected = [KEY_A];
    await expect(service.add('openai', KEY_A)).rejects.toThrow(
      PlatformKeyError,
    );
    expect(await service.list()).toEqual([]);
    expect(
      await prisma.aiRequest.findMany({ where: { payer: 'PLATFORM' } }),
    ).toMatchObject([{ userId: null, status: 'FAILED', errorType: 'AUTH' }]);
  });

  it('switches back and forth, keeping both keys', async () => {
    const a = await service.add('openai', KEY_A, { activate: true });
    const b = await service.add('openai', KEY_B);

    await service.activate(b.id);
    expect(await activeIds()).toEqual([b.id]);
    await service.activate(a.id);
    expect(await activeIds()).toEqual([a.id]);
    expect(await service.list()).toHaveLength(2);
  });

  it('keeps the current key when the new one stops working', async () => {
    const a = await service.add('openai', KEY_A, { activate: true });
    const b = await service.add('openai', KEY_B);
    rejected = [KEY_B];

    await expect(service.activate(b.id)).rejects.toThrow(PlatformKeyError);
    expect(await activeIds()).toEqual([a.id]);
    expect((await service.list())[1].status).toBe('INVALID');
  });

  it('revokes only inactive keys', async () => {
    const a = await service.add('openai', KEY_A, { activate: true });
    const b = await service.add('openai', KEY_B);

    await expect(service.revoke(a.id)).rejects.toThrow(PlatformKeyError);
    await service.revoke(b.id);
    expect((await service.list())[1]).toMatchObject({
      status: 'REVOKED',
      encryptedKey: null,
    });
    await expect(service.activate(b.id)).rejects.toThrow(PlatformKeyError);
    expect(await activeIds()).toEqual([a.id]);
  });

  it('refuses providers not open to the platform', async () => {
    await expect(service.add('custom', KEY_A)).rejects.toThrow(
      PlatformKeyError,
    );
  });

  it('lets the database reject a second active key', async () => {
    await service.add('openai', KEY_A, { activate: true });
    const b = await service.add('openai', KEY_B);

    await expect(
      prisma.aiCredential.update({
        where: { id: b.id },
        data: { isActive: true },
      }),
    ).rejects.toThrow();
  });
});
