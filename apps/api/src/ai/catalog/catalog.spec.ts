import { catalog } from './catalog';

const unique = (values: string[]) => new Set(values).size === values.length;

describe('catalog', () => {
  it('has no duplicate provider, model or plan ids', () => {
    expect(unique(catalog.providers.map((p) => p.id))).toBe(true);
    expect(unique(catalog.plans.map((p) => p.id))).toBe(true);
    for (const provider of catalog.providers) {
      expect(unique(provider.models.map((m) => m.apiModelId))).toBe(true);
    }
  });

  it('offers one platform model per tier on each platform provider', () => {
    for (const provider of catalog.providers) {
      const tiers = provider.models
        .filter((m) => m.onPlatform)
        .map((m) => m.tier)
        .sort();
      expect(tiers).toEqual(provider.platformEnabled ? ['FAST', 'SMART'] : []);
    }
  });

  it('prices every model in whole micro-USD', () => {
    for (const model of catalog.providers.flatMap((p) => p.models)) {
      for (const amount of Object.values(model.price)) {
        expect(Number.isInteger(amount)).toBe(true);
        expect(amount).toBeGreaterThan(0);
      }
    }
  });
});
