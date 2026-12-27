import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import type { AccessTokenResponse } from '@easy-reachout-ai/shared';
import { api } from '@/lib/axios';
import { TokensPanel } from './tokens-panel';

const HOUR_MS = 60 * 60 * 1000;
const inHours = (hours: number) =>
  new Date(Date.now() + hours * HOUR_MS).toISOString();

const token = (
  id: string,
  extra: Partial<AccessTokenResponse> = {},
): AccessTokenResponse => ({
  id,
  name: `Token ${id}`,
  last4: 'wxyz',
  permissions: ['jobs:read', 'jobs:write'],
  createdAt: '2026-12-25T00:00:00.000Z',
  expiresAt: inHours(24 * 60),
  lastUsedAt: null,
  ...extra,
});

const SECRET = 'ero_a-secret-only-for-tests';
const writeText = jest.fn();
const scrollIntoView = jest.fn();

describe('TokensPanel', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
    writeText.mockReset().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
    // jsdom doesn't have it. Newer browsers return a promise.
    scrollIntoView.mockReset().mockResolvedValue(undefined);
    Element.prototype.scrollIntoView = scrollIntoView;
  });
  afterEach(() => mock.restore());

  const show = async (tokens: AccessTokenResponse[] = []) => {
    mock.onGet('/access-tokens').reply(200, tokens);
    render(<TokensPanel />);
    await screen.findByText('Your tokens');
  };
  const click = (name: string) =>
    fireEvent.click(screen.getByRole('button', { name }));
  const typeName = (value: string) =>
    fireEvent.change(screen.getByLabelText('Name'), { target: { value } });
  const form = () => within(screen.getByRole('form', { name: 'Create token' }));
  const submit = () =>
    fireEvent.click(form().getByRole('button', { name: 'Create token' }));
  const row = (name: string) =>
    within(screen.getByText(name).closest('li') as HTMLElement);

  const create = async () => {
    mock
      .onPost('/access-tokens')
      .reply(201, { ...token('new'), token: SECRET });
    click('Create token');
    typeName('Laptop');
    submit();
    await screen.findByRole('region', { name: 'New token' });
  };

  it('offers a retry when loading fails', async () => {
    mock.onGet('/access-tokens').networkErrorOnce();
    mock.onGet('/access-tokens').reply(200, []);
    render(<TokensPanel />);
    expect(await screen.findByText(/Network error/)).toBeInTheDocument();

    click('Try again');
    expect(await screen.findByText('No tokens yet')).toBeInTheDocument();
  });

  it('says what each token can do, and when it stops', async () => {
    await show([
      token('a', { lastUsedAt: '2026-12-26T06:00:00.000Z' }),
      token('b', { permissions: ['jobs:read'], expiresAt: inHours(48) }),
      token('c', { permissions: ['jobs:write'], expiresAt: inHours(-1) }),
    ]);

    expect(row('Token a').getByText(/Can see, add/)).toHaveTextContent('wxyz');
    expect(row('Token a').getByText(/Last used 26 Dec/)).toBeInTheDocument();
    expect(row('Token a').queryByText(/Expires in/)).not.toBeInTheDocument();
    expect(row('Token b').getByText(/only see/)).toBeInTheDocument();
    expect(row('Token b').getByText('Expires in 2 days')).toBeInTheDocument();
    expect(row('Token b').getByText('Never used')).toBeInTheDocument();
    expect(row('Token c').getByText('Expired')).toBeInTheDocument();
    expect(
      row('Token c').getByRole('button', { name: 'Remove Token c' }),
    ).toBeInTheDocument();
  });

  describe('creating', () => {
    it('checks the fields before sending anything', async () => {
      await show();
      click('Create token');
      for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box);
      submit();

      expect(screen.getByText('Enter a name')).toBeInTheDocument();
      expect(
        screen.getByText('Choose at least one permission'),
      ).toBeInTheDocument();
      expect(mock.history.post).toHaveLength(0);
    });

    it('starts with both permissions and 90 days', async () => {
      await show();
      await create();

      expect(JSON.parse(mock.history.post[0].data as string)).toEqual({
        name: 'Laptop',
        permissions: ['jobs:read', 'jobs:write'],
        expiresInDays: 90,
      });
    });

    it('sends what was chosen', async () => {
      await show();
      mock.onPost('/access-tokens').reply(400, { message: 'No' });
      click('Create token');
      typeName('Laptop');
      fireEvent.click(
        screen.getByRole('checkbox', { name: /Add and change jobs/ }),
      );
      fireEvent.change(screen.getByLabelText('How long should it work?'), {
        target: { value: '30' },
      });
      submit();

      // A failed save keeps the form.
      expect(await screen.findByText('No')).toBeInTheDocument();
      expect(screen.getByLabelText('Name')).toHaveValue('Laptop');
      expect(JSON.parse(mock.history.post[0].data as string)).toEqual({
        name: 'Laptop',
        permissions: ['jobs:read'],
        expiresInDays: 30,
      });
    });

    it('shows the token once, to copy', async () => {
      await show();
      await create();
      expect(screen.getByLabelText('New access token')).toHaveValue(SECRET);
      expect(scrollIntoView).toHaveBeenCalled();
      expect(row('Token new').getByText('Never used')).toBeInTheDocument();

      click('Copy token');
      expect(
        await screen.findByRole('button', { name: 'Copied' }),
      ).toBeInTheDocument();
      expect(writeText).toHaveBeenCalledWith(SECRET);

      click('Done');
      expect(
        screen.queryByLabelText('New access token'),
      ).not.toBeInTheDocument();
      expect(document.body.innerHTML).not.toContain(SECRET);
    });

    it('says so when the browser refuses to copy', async () => {
      writeText.mockRejectedValue(new Error('denied'));
      await show();
      await create();
      click('Copy token');

      expect(await screen.findByText(/didn't allow it/)).toBeInTheDocument();
      const input = screen.getByLabelText<HTMLInputElement>('New access token');
      expect([input.selectionStart, input.selectionEnd]).toEqual([
        0,
        SECRET.length,
      ]);
    });
  });

  describe('revoking', () => {
    const confirm = async (action: string) => {
      const dialog = within(await screen.findByRole('alertdialog'));
      fireEvent.click(dialog.getByRole('button', { name: action }));
    };

    it('asks first, then takes the token off the list', async () => {
      await show([token('a'), token('b')]);
      mock.onDelete('/access-tokens/a').reply(204);
      click('Revoke Token a');
      await screen.findByRole('alertdialog');
      expect(mock.history.delete).toHaveLength(0);

      await confirm('Revoke token');
      await waitFor(() =>
        expect(screen.queryByText('Token a')).not.toBeInTheDocument(),
      );
      expect(screen.getByText('Token b')).toBeInTheDocument();
    });

    it('keeps the token and says why when it fails', async () => {
      await show([token('a')]);
      mock.onDelete('/access-tokens/a').networkError();
      click('Revoke Token a');
      await confirm('Revoke token');

      expect(await screen.findByText(/Network error/)).toBeInTheDocument();
      expect(screen.getByText('Token a')).toBeInTheDocument();
    });

    it('stops showing a new token once it is revoked', async () => {
      await show();
      await create();
      mock.onDelete('/access-tokens/new').reply(204);
      click('Revoke Token new');
      await confirm('Revoke token');

      expect(await screen.findByText('No tokens yet')).toBeInTheDocument();
      expect(
        screen.queryByLabelText('New access token'),
      ).not.toBeInTheDocument();
    });
  });
});
