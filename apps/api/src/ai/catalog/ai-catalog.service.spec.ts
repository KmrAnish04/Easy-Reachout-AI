import { PrismaService } from '../../prisma/prisma.service';
import { AiCatalogService } from './ai-catalog.service';

describe('AiCatalogService', () => {
  const findProviders = jest.fn();
  const findModels = jest.fn();
  const service = new AiCatalogService({
    aiProvider: { findMany: findProviders },
    aiModel: { findMany: findModels },
  } as unknown as PrismaService);

  it('loads the catalog on startup and replaces it on refresh', async () => {
    findProviders.mockResolvedValue([{ id: 'p' }]);
    findModels.mockResolvedValue([
      { id: 'm1', providerId: 'p', prices: [{ id: 'price1' }] },
      { id: 'm2', providerId: 'p', prices: [] },
    ]);
    await service.onModuleInit();

    expect(service.getProvider('p')).toEqual({ id: 'p' });
    expect(service.getModels('p')).toHaveLength(2);
    expect(service.getModel('m1')?.price).toEqual({ id: 'price1' });
    expect(service.getModel('m2')?.price).toBeNull();

    findProviders.mockResolvedValue([]);
    findModels.mockResolvedValue([]);
    await service.refresh();

    expect(service.getProviders()).toEqual([]);
    expect(service.getModel('m1')).toBeUndefined();
  });
});
