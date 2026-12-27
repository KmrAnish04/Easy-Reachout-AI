import { render, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { api } from '@/lib/axios';
import { SaveTimezone } from './save-timezone';

describe('SaveTimezone', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
  });
  afterEach(() => mock.restore());

  it.each([204, 500])(
    'sends the timezone, whatever comes back',
    async (code) => {
      mock.onPatch('/auth/me').reply(code);
      render(<SaveTimezone />);

      await waitFor(() => expect(mock.history.patch).toHaveLength(1));
      expect(JSON.parse(mock.history.patch[0].data as string)).toEqual({
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
    },
  );
});
