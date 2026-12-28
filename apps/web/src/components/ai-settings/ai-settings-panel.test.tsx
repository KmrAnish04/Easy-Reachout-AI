import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import type {
  AiCatalogModel,
  AiCatalogProvider,
  AiCredentialResponse,
  AiSettings,
  AiUsage,
} from '@easy-reachout-ai/shared';
import { api } from '@/lib/axios';
import { AiSettingsPanel } from './ai-settings-panel';

const model = (
  id: string,
  tier: 'FAST' | 'SMART',
  extra: Partial<AiCatalogModel> = {},
): AiCatalogModel => ({
  id,
  displayName: `Model ${id}`,
  tier,
  status: 'ACTIVE',
  supportsVision: true,
  supportsTools: true,
  supportsStructuredOutput: true,
  contextWindow: 1_050_000,
  ...extra,
});

const CATALOG: AiCatalogProvider[] = [
  {
    id: 'openai',
    name: 'OpenAI',
    isCustom: false,
    models: [
      model('o-smart', 'SMART'),
      model('o-fast', 'FAST', { supportsVision: false }),
      model('o-old', 'FAST', { status: 'RETIRED' }),
    ],
  },
  {
    id: 'google',
    name: 'Google',
    isCustom: false,
    models: [model('g-fast', 'FAST')],
  },
  { id: 'custom', name: 'Custom', isCustom: true, models: [] },
];

const key = (
  id: string,
  providerId = 'openai',
  extra: Partial<AiCredentialResponse> = {},
): AiCredentialResponse => ({
  id,
  providerId,
  label: `Key ${id}`,
  baseUrl: null,
  last4: 'wxyz',
  status: 'ACTIVE',
  lastVerifiedAt: null,
  lastError: null,
  createdAt: '2026-12-25T00:00:00.000Z',
  ...extra,
});

const DEFAULTS: AiSettings = {
  mode: 'PLATFORM',
  allowPlatformFallback: false,
  models: { FAST: null, SMART: null },
};
const BYOK: AiSettings = { ...DEFAULTS, mode: 'BYOK' };

const USAGE: AiUsage = {
  period: '2026-12',
  spentMicroUsd: 250_000,
  budgetMicroUsd: 1_000_000,
  requestCount: 3,
};

describe('AiSettingsPanel', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });
  afterEach(() => mock.restore());

  async function show({
    keys = [],
    settings = DEFAULTS,
    usage = USAGE,
  }: {
    keys?: AiCredentialResponse[];
    settings?: AiSettings;
    usage?: AiUsage;
  } = {}) {
    mock.onGet('/ai/catalog').reply(200, CATALOG);
    mock.onGet('/ai/credentials').reply(200, keys);
    mock.onGet('/ai/settings').reply(200, settings);
    mock.onGet('/ai/usage').reply(200, usage);
    render(<AiSettingsPanel />);
    await screen.findByText('Your keys');
  }

  const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const click = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name }));
  const sent = (method: 'post' | 'put') =>
    mock.history[method].map(({ data }) => JSON.parse(data));
  const picker = (name: string) => within(screen.getByRole('group', { name }));
  const optionsOf = (select: HTMLElement) =>
    within(select)
      .getAllByRole('option')
      .map(({ textContent }) => textContent);

  it('offers a retry when loading fails', async () => {
    mock.onGet('/ai/catalog').networkErrorOnce();
    mock.onGet().reply(200, []);
    render(<AiSettingsPanel />);
    expect(await screen.findByText(/Network error/)).toBeInTheDocument();

    mock.resetHandlers();
    mock.onGet('/ai/catalog').reply(200, CATALOG);
    mock.onGet('/ai/credentials').reply(200, []);
    mock.onGet('/ai/settings').reply(200, DEFAULTS);
    mock.onGet('/ai/usage').reply(200, USAGE);
    click('Try again');
    expect(await screen.findByText('Your keys')).toBeInTheDocument();
  });

  describe('usage', () => {
    it('shows spend against the budget on the app’s AI only', async () => {
      await show();
      expect(screen.getByText('$0.25 of $1.00')).toBeInTheDocument();
      expect(screen.getByRole('progressbar')).toHaveAttribute(
        'aria-valuenow',
        '25',
      );
      expect(screen.getByText(/3 requests/)).toHaveTextContent('January 1');

      fireEvent.click(screen.getByRole('radio', { name: /Your own key/ }));
      expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    });

    it('doesn’t round a tiny spend to nothing, and says when it’s used up', async () => {
      await show({ usage: { ...USAGE, spentMicroUsd: 12 } });
      expect(screen.getByText(/less than \$0.01/)).toBeInTheDocument();
      expect(screen.queryByText(/used up/)).not.toBeInTheDocument();
    });

    it('says when the budget is used up', async () => {
      await show({ usage: { ...USAGE, spentMicroUsd: 1_100_000 } });
      expect(screen.getByText(/used up/)).toBeInTheDocument();
      expect(screen.getByRole('progressbar')).toHaveAttribute(
        'aria-valuenow',
        '100',
      );
    });
  });

  describe('adding a key', () => {
    it('checks the fields before sending anything', async () => {
      await show();
      click('Add a key');
      type('Provider', 'custom');
      type('API key', 'short');
      type('Base URL', 'nope');
      click('Save key');

      expect(screen.getByText('Enter a name')).toBeInTheDocument();
      expect(screen.getByText('This key is too short')).toBeInTheDocument();
      expect(screen.getByText('Enter a full URL')).toBeInTheDocument();
      expect(screen.getByLabelText('API key')).toHaveAttribute(
        'aria-invalid',
        'true',
      );
      expect(sent('post')).toEqual([]);
    });

    it('saves the key and shows only its last 4 characters', async () => {
      await show();
      mock.onPost('/ai/credentials').reply(201, key('new'));
      click('Add a key');
      type('Name', 'Mine');
      type('API key', 'sk-secret-key-wxyz');
      click('Save key');

      expect(await screen.findByText('Key new')).toBeInTheDocument();
      expect(screen.getByText('OpenAI, ending in wxyz')).toBeInTheDocument();
      expect(screen.queryByLabelText('API key')).not.toBeInTheDocument();
      expect(document.body.innerHTML).not.toContain('sk-secret');
      expect(sent('post')).toEqual([
        { providerId: 'openai', label: 'Mine', apiKey: 'sk-secret-key-wxyz' },
      ]);
    });

    it('sends the base URL for custom endpoints only', async () => {
      await show();
      mock.onPost('/ai/credentials').reply(400, { message: 'No' });
      click('Add a key');
      type('Provider', 'custom');
      type('Name', 'Mine');
      type('API key', 'sk-secret-key-wxyz');
      type('Base URL', 'https://ai.example.com/v1');
      click('Save key');
      await screen.findByText('No');

      type('Provider', 'openai');
      expect(screen.queryByLabelText('Base URL')).not.toBeInTheDocument();
      click('Save key');
      await screen.findByText('No');

      const [custom, openai] = sent('post');
      expect(custom.baseUrl).toBe('https://ai.example.com/v1');
      expect(openai).not.toHaveProperty('baseUrl');
    });

    it('shows why a key was rejected and keeps the form', async () => {
      await show();
      mock
        .onPost('/ai/credentials')
        .reply(400, { message: 'The provider rejected this key' });
      click('Add a key');
      type('Name', 'Mine');
      type('API key', 'sk-secret-key-wxyz');
      click('Save key');

      expect(
        await screen.findByText('The provider rejected this key'),
      ).toBeInTheDocument();
      expect(screen.getByLabelText('Name')).toHaveValue('Mine');
      expect(screen.getByRole('button', { name: 'Save key' })).toBeEnabled();
    });
  });

  describe('saved keys', () => {
    it('updates the status after a check', async () => {
      await show({ keys: [key('a')] });
      expect(screen.getByText('Working')).toBeInTheDocument();
      mock
        .onPost('/ai/credentials/a/verify')
        .reply(
          200,
          key('a', 'openai', { status: 'INVALID', lastError: 'Rejected' }),
        );
      click('Verify Key a');

      expect(await screen.findByText('Not working')).toBeInTheDocument();
      expect(screen.getByText('Rejected')).toBeInTheDocument();
    });

    it('asks before removing a key, then clears the choices that use it', async () => {
      const choice = {
        credentialId: 'a',
        modelId: 'o-fast',
        customModelName: null,
      };
      await show({
        keys: [key('a'), key('b')],
        settings: { ...BYOK, models: { FAST: choice, SMART: null } },
      });
      mock.onDelete('/ai/credentials/a').reply(204);
      click('Remove Key a');
      const dialog = within(await screen.findByRole('alertdialog'));
      expect(dialog.getByText(/choices that use it/)).toBeInTheDocument();
      expect(mock.history.delete).toHaveLength(0);

      fireEvent.click(dialog.getByRole('button', { name: 'Remove key' }));
      await waitFor(() =>
        expect(screen.queryByText('Key a')).not.toBeInTheDocument(),
      );
      expect(screen.getByText('Key b')).toBeInTheDocument();
      expect(picker('Fast model').getByLabelText('Key')).toHaveValue('');
      expect(
        screen.getByRole('button', { name: 'Save changes', hidden: true }),
      ).toBeDisabled();
    });
  });

  describe('preferences', () => {
    it('saves the mode, the fallback and a model for each tier', async () => {
      await show({ keys: [key('a'), key('b', 'google')] });
      mock
        .onPut('/ai/settings')
        .reply(({ data }) => [200, JSON.parse(data as string)]);
      expect(
        screen.getByRole('button', { name: 'Save changes' }),
      ).toBeDisabled();

      fireEvent.click(screen.getByRole('radio', { name: /Your own key/ }));
      fireEvent.click(screen.getByRole('switch', { name: /Fall back/ }));
      const fast = picker('Fast model');
      fireEvent.change(fast.getByLabelText('Key'), { target: { value: 'a' } });

      // Starts on the tier's own model, and lists only this provider's.
      expect(fast.getByLabelText('Model')).toHaveValue('o-fast');
      expect(optionsOf(fast.getByLabelText('Model'))).toEqual([
        'Model o-smart',
        'Model o-fast',
      ]);
      expect(fast.queryByText('Reads images')).not.toBeInTheDocument();
      expect(fast.getByText('Uses tools')).toBeInTheDocument();
      expect(fast.getByText('1.05M token context')).toBeInTheDocument();

      const smart = picker('Smart model');
      fireEvent.change(smart.getByLabelText('Key'), { target: { value: 'b' } });
      expect(smart.getByLabelText('Model')).toHaveValue('g-fast');

      click('Save changes');
      expect(await screen.findByText('Saved.')).toBeInTheDocument();
      expect(sent('put')).toEqual([
        {
          mode: 'BYOK',
          allowPlatformFallback: true,
          models: {
            FAST: {
              credentialId: 'a',
              modelId: 'o-fast',
              customModelName: null,
            },
            SMART: {
              credentialId: 'b',
              modelId: 'g-fast',
              customModelName: null,
            },
          },
        },
      ]);
      expect(
        screen.getByRole('button', { name: 'Save changes' }),
      ).toBeDisabled();
    });

    it('needs a typed model name for a custom endpoint', async () => {
      await show({ keys: [key('c', 'custom')], settings: BYOK });
      mock
        .onPut('/ai/settings')
        .reply(({ data }) => [200, JSON.parse(data as string)]);
      const fast = picker('Fast model');
      fireEvent.change(fast.getByLabelText('Key'), { target: { value: 'c' } });
      click('Save changes');
      expect(fast.getByText('Enter a model name')).toBeInTheDocument();
      expect(sent('put')).toEqual([]);

      fireEvent.change(fast.getByLabelText('Model name'), {
        target: { value: ' llama ' },
      });
      click('Save changes');
      await screen.findByText('Saved.');
      expect(sent('put')[0].models.FAST).toEqual({
        credentialId: 'c',
        modelId: null,
        customModelName: 'llama',
      });
    });

    it('keeps the changes when saving fails', async () => {
      await show();
      mock.onPut('/ai/settings').reply(400, { message: 'Key not found' });
      fireEvent.click(screen.getByRole('radio', { name: /Your own key/ }));
      click('Save changes');

      expect(await screen.findByText('Key not found')).toBeInTheDocument();
      expect(screen.getByRole('radio', { name: /Your own key/ })).toBeChecked();
      expect(
        screen.getByRole('button', { name: 'Save changes' }),
      ).toBeEnabled();
    });

    it('still shows a retired model or broken key that is in use', async () => {
      await show({
        keys: [key('a', 'openai', { status: 'INVALID' })],
        settings: {
          ...BYOK,
          models: {
            FAST: {
              credentialId: 'a',
              modelId: 'o-old',
              customModelName: null,
            },
            SMART: null,
          },
        },
      });
      const fast = picker('Fast model');
      expect(fast.getByLabelText('Key')).toHaveDisplayValue(
        'Key a (wxyz), not working',
      );
      expect(fast.getByLabelText('Model')).toHaveDisplayValue(
        'Model o-old (no longer available)',
      );
    });
  });
});
