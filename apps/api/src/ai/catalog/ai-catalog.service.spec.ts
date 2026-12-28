import { Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { AiCatalogRepository } from './ai-catalog.repository';
import { AiCatalogService, REFRESH_MS } from './ai-catalog.service';

describe('AiCatalogService', () => {
  const findProviders = jest.fn();
  const findModels = jest.fn();
  const service = new AiCatalogService(
    new AiCatalogRepository({
      aiProvider: { findMany: findProviders },
      aiModel: { findMany: findModels },
    } as unknown as PrismaService),
  );

  beforeEach(() => jest.useFakeTimers());
  afterEach(() => {
    service.onModuleDestroy();
    jest.useRealTimers();
  });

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

  it('picks up changes by itself, and keeps the old copy on failure', async () => {
    const logged = jest.spyOn(Logger.prototype, 'error').mockImplementation();
    findModels.mockResolvedValue([]);
    findProviders.mockResolvedValue([{ id: 'old' }]);
    await service.onModuleInit();

    findProviders.mockRejectedValueOnce(new Error('connection lost'));
    await jest.advanceTimersByTimeAsync(REFRESH_MS);
    expect(service.getProviders()).toEqual([{ id: 'old' }]);
    expect(logged).toHaveBeenCalledTimes(1);

    findProviders.mockResolvedValue([{ id: 'new' }]);
    await jest.advanceTimersByTimeAsync(REFRESH_MS);
    expect(service.getProviders()).toEqual([{ id: 'new' }]);
  });

  it('offers users only the providers that take their keys', async () => {
    const provider = { byokEnabled: true, defaultBaseUrl: 'https://p.test' };
    findProviders.mockResolvedValue([
      { ...provider, id: 'custom', name: 'A custom one', defaultBaseUrl: null },
      { ...provider, id: 'z', name: 'Zeta' },
      { ...provider, id: 'b', name: 'Beta' },
      { ...provider, id: 'off', name: 'Off', byokEnabled: false },
    ]);
    findModels.mockResolvedValue([
      { id: 'm', providerId: 'z', displayName: 'M', prices: [{ id: 'x' }] },
    ]);
    await service.onModuleInit();

    const offered = service.getByokCatalog();
    expect(offered.map((p) => [p.id, p.isCustom])).toEqual([
      ['b', false],
      ['z', false],
      ['custom', true],
    ]);
    expect(offered[1].models).toHaveLength(1);
    expect(offered[1].models[0]).not.toHaveProperty('price');
  });

  it('stops refreshing when the app closes', async () => {
    await service.onModuleInit();
    service.onModuleDestroy();
    findProviders.mockClear();

    await jest.advanceTimersByTimeAsync(REFRESH_MS * 2);
    expect(findProviders).not.toHaveBeenCalled();
  });
});
