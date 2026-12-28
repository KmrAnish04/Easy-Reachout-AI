import { randomUUID } from 'crypto';
import { PrismaClient } from '@prisma/client';
import { Catalog, CatalogModel } from '../src/ai/catalog/catalog';
import { syncCatalog } from '../src/ai/catalog/sync-catalog';

// Uses throwaway ids and removes them, so the synced catalog stays as it is.
describe('syncCatalog (e2e)', () => {
  const prisma = new PrismaClient();
  const providerId = `test-${randomUUID()}`;

  const model = (
    apiModelId: string,
    extra: Partial<CatalogModel> = {},
  ): CatalogModel => ({
    apiModelId,
    displayName: apiModelId,
    tier: 'FAST',
    supportsVision: false,
    supportsTools: false,
    supportsStructuredOutput: false,
    contextWindow: 1000,
    maxOutputTokens: 100,
    status: 'ACTIVE',
    onPlatform: false,
    price: {
      inputMicroUsdPerMTok: 1,
      outputMicroUsdPerMTok: 2,
      cachedInputMicroUsdPerMTok: 1,
    },
    ...extra,
  });

  const source = (models: CatalogModel[]): Catalog => ({
    plans: [],
    providers: [
      {
        id: providerId,
        name: 'Test',
        adapter: 'OPENAI',
        defaultBaseUrl: null,
        platformEnabled: false,
        byokEnabled: false,
        models,
      },
    ],
  });

  const snapshot = () =>
    prisma.aiModel.findMany({
      where: { providerId },
      include: { prices: { orderBy: { effectiveFrom: 'asc' } } },
      orderBy: { apiModelId: 'asc' },
    });

  const priceCount = () =>
    prisma.aiModelPrice.count({ where: { model: { providerId } } });

  afterEach(async () => {
    await prisma.aiModelPrice.deleteMany({ where: { model: { providerId } } });
    await prisma.aiModel.deleteMany({ where: { providerId } });
    await prisma.aiProvider.deleteMany({ where: { id: providerId } });
  });

  afterAll(() => prisma.$disconnect());

  it('gives the same rows when run twice', async () => {
    const file = source([model('a', { replacedBy: 'b' }), model('b')]);

    await syncCatalog(prisma, file);
    const first = await snapshot();
    const report = await syncCatalog(prisma, file);

    expect(await snapshot()).toEqual(first);
    expect(report.newPrices).toEqual([]);
    expect(first[0].replacedById).toBe(first[1].id);
  });

  it('adds exactly one price row when one price changes', async () => {
    await syncCatalog(prisma, source([model('a'), model('b')]));
    const before = await priceCount();

    const changed = model('a');
    changed.price.outputMicroUsdPerMTok = 3;
    const report = await syncCatalog(prisma, source([changed, model('b')]));

    expect(report.newPrices).toEqual([`${providerId}/a`]);
    expect(await priceCount()).toBe(before + 1);
  });

  it('reports a model missing from the file without removing it', async () => {
    await syncCatalog(prisma, source([model('a'), model('b')]));

    const report = await syncCatalog(prisma, source([model('a')]));

    expect(report.missingModels).toContain(`${providerId}/b`);
    expect(await snapshot()).toHaveLength(2);
  });

  it('writes nothing when replacedBy names an unknown model', async () => {
    const file = source([model('a', { replacedBy: 'nope' })]);

    await expect(syncCatalog(prisma, file)).rejects.toThrow('nope');
    expect(await snapshot()).toEqual([]);
  });
});
