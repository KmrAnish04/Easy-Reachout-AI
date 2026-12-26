import { AiSettings } from '@easy-reachout-ai/shared';
import { AiCatalogService } from '../catalog/ai-catalog.service';
import { AiCredentialsRepository } from '../credentials/ai-credentials.repository';
import { AiLimitsService } from '../limits/ai-limits.service';
import { AiSettingsRepository } from '../settings/ai-settings.repository';
import { AiResolver, ResolveOptions } from './ai-resolver';

type KeyState = 'ACTIVE' | 'INVALID' | 'REVOKED' | 'none';

const model = (id: string, providerId: string, rest: object = {}) => ({
  id,
  providerId,
  apiModelId: `${id}-api`,
  tier: 'FAST',
  status: 'ACTIVE',
  replacedById: null,
  onPlatform: false,
  supportsVision: true,
  supportsTools: true,
  supportsStructuredOutput: true,
  ...rest,
});

describe('AiResolver', () => {
  let settings: AiSettings;
  let ownKey: KeyState;
  let platformKey: KeyState;
  let platformAvailable: boolean;
  let providers: any[];
  let models: any[];

  const key = (id: string, providerId: string, status: KeyState) =>
    status === 'none' ? null : { id, providerId, status };
  const findOwnKey = jest.fn(async () => key('own', 'byok', ownKey));

  const resolver = new AiResolver(
    { findForUser: async () => settings } as unknown as AiSettingsRepository,
    {
      findForUser: findOwnKey,
      findAllForUser: async () =>
        ['none', 'REVOKED'].includes(ownKey) ? [] : [await findOwnKey()],
      findActiveForPlatform: async () => key('app', 'platform', platformKey),
    } as unknown as AiCredentialsRepository,
    {
      getProvider: (id: string) => providers.find((p) => p.id === id),
      getModels: (id: string) => models.filter((m) => m.providerId === id),
      getModel: (id: string) => models.find((m) => m.id === id),
    } as unknown as AiCatalogService,
    {
      isPlatformAvailable: async () => platformAvailable,
    } as unknown as AiLimitsService,
  );

  /** A short summary of the result: who pays and which model, or the error. */
  const resolve = (options: Partial<ResolveOptions> = {}): Promise<string> =>
    resolver.resolve('user', { tier: 'FAST', ...options }).then(
      (r) =>
        `${r.payer} ${r.credential.id} ${r.provider.id} ${r.model.name}` +
        (r.model.entry ? '' : ' (custom)'),
      (error) => error.code ?? error,
    );

  const OWN = 'USER own byok chosen-api';
  const APP = 'PLATFORM app platform default-api';

  beforeEach(() => {
    settings = {
      mode: 'BYOK',
      allowPlatformFallback: false,
      models: {
        FAST: { credentialId: 'own', modelId: 'chosen', customModelName: null },
        SMART: null,
      },
    };
    ownKey = 'ACTIVE';
    platformKey = 'ACTIVE';
    platformAvailable = true;
    providers = [
      { id: 'byok', byokEnabled: true, platformEnabled: false },
      { id: 'platform', byokEnabled: true, platformEnabled: true },
    ];
    models = [
      model('chosen', 'byok'),
      model('not-offered', 'platform'),
      model('default', 'platform', { onPlatform: true }),
      model('smart', 'platform', { onPlatform: true, tier: 'SMART' }),
    ];
  });

  it("only blocks the app's keys when those are switched off", async () => {
    platformAvailable = false;
    expect(await resolve()).toBe(OWN);

    settings.allowPlatformFallback = true;
    ownKey = 'INVALID';
    expect(await resolve()).toBe('KEY_INVALID');

    settings.mode = 'PLATFORM';
    expect(await resolve()).toBe('PLATFORM_DISABLED');
  });

  describe('every mode, key state and fallback setting', () => {
    const states: KeyState[] = ['ACTIVE', 'INVALID', 'REVOKED', 'none'];
    const ownError = {
      ACTIVE: '',
      INVALID: 'KEY_INVALID',
      REVOKED: 'NO_KEY',
      none: 'NO_KEY',
    };
    const cases = (['PLATFORM', 'BYOK'] as const).flatMap((mode) =>
      [false, true].flatMap((fallback) =>
        states.flatMap((own) =>
          // A revoked key can't be the active one.
          (['ACTIVE', 'INVALID', 'none'] as const).map((app) => {
            let expected: string;
            if (mode === 'PLATFORM') {
              expected = app === 'ACTIVE' ? APP : 'PLATFORM_DISABLED';
            } else if (own === 'ACTIVE') {
              expected = OWN;
            } else {
              expected = fallback && app === 'ACTIVE' ? APP : ownError[own];
            }
            return { mode, fallback, own, app, expected };
          }),
        ),
      ),
    );

    it.each(cases)(
      '$mode, fallback $fallback, own key $own, app key $app: $expected',
      async ({ mode, fallback, own, app, expected }) => {
        settings = { ...settings, mode, allowPlatformFallback: fallback };
        ownKey = own;
        platformKey = app;

        expect(await resolve()).toBe(expected);
      },
    );
  });

  describe('the app’s model', () => {
    beforeEach(() => {
      settings.mode = 'PLATFORM';
    });

    it('is the one offered for the tier', async () => {
      expect(await resolve({ tier: 'SMART' })).toContain('smart-api');
    });

    it('is never a retired one', async () => {
      models = [
        model('default', 'platform', { onPlatform: true, status: 'RETIRED' }),
      ];
      expect(await resolve()).toBe('NO_MODEL_FOR_TIER');
    });

    it('must have the needed capabilities', async () => {
      models = [
        model('default', 'platform', {
          onPlatform: true,
          supportsVision: false,
        }),
      ];
      expect(await resolve({ needs: ['tools'] })).toBe(APP);
      expect(await resolve({ needs: ['tools', 'vision'] })).toBe(
        'CAPABILITY_MISSING',
      );
    });

    it('needs a provider that may hold the app’s key', async () => {
      providers[1].platformEnabled = false;
      expect(await resolve()).toBe('PLATFORM_DISABLED');
    });
  });

  // The fallback covers failing keys only, so it changes none of these.
  describe.each([false, true])('the user’s model, fallback %s', (fallback) => {
    beforeEach(() => {
      settings.allowPlatformFallback = fallback;
    });

    const retired = (id: string, replacedById: string | null) =>
      model(id, 'byok', { status: 'RETIRED', replacedById });

    it('must be chosen, once there is a key', async () => {
      expect(await resolve({ tier: 'SMART' })).toBe('NO_MODEL_FOR_TIER');
    });

    it('still works when deprecated', async () => {
      models = [model('chosen', 'byok', { status: 'DEPRECATED' })];
      expect(await resolve()).toBe(OWN);
    });

    it('is replaced when retired, through several replacements', async () => {
      models = [
        retired('chosen', 'next'),
        retired('next', 'latest'),
        model('latest', 'byok'),
      ];
      expect(await resolve()).toBe('USER own byok latest-api');
    });

    it('fails when retired with no usable replacement', async () => {
      models = [retired('chosen', null)];
      expect(await resolve()).toBe('MODEL_RETIRED');

      models = [retired('chosen', 'next'), retired('next', 'chosen')];
      expect(await resolve()).toBe('MODEL_RETIRED');
    });

    it.each([
      ['vision', 'supportsVision'],
      ['tools', 'supportsTools'],
      ['structuredOutput', 'supportsStructuredOutput'],
    ] as const)('must support %s when needed', async (need, field) => {
      models = [model('chosen', 'byok', { [field]: false })];
      expect(await resolve()).toBe(OWN);
      expect(await resolve({ needs: [need] })).toBe('CAPABILITY_MISSING');
    });

    it('checks the replacement’s capabilities, not the old model’s', async () => {
      models = [
        retired('chosen', 'next'),
        model('next', 'byok', { supportsVision: false }),
      ];
      expect(await resolve({ needs: ['vision'] })).toBe('CAPABILITY_MISSING');
    });

    it('may be a custom name, whose capabilities are unknown', async () => {
      settings.models.FAST = {
        credentialId: 'own',
        modelId: null,
        customModelName: 'llama',
      };
      expect(await resolve({ needs: ['vision'] })).toBe(
        'USER own byok llama (custom)',
      );
    });
  });

  it('treats a key of a switched-off provider as not working', async () => {
    providers[0].byokEnabled = false;
    expect(await resolve()).toBe('KEY_INVALID');
  });

  it('doesn’t hide other errors behind the fallback', async () => {
    settings.allowPlatformFallback = true;
    const failure = new Error('connection lost');
    findOwnKey.mockRejectedValueOnce(failure);
    expect(await resolve()).toBe(failure);
  });
});
