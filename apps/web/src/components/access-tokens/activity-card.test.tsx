import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import type { ToolCallResponse } from '@easy-reachout-ai/shared';
import { api } from '@/lib/axios';
import { ActivityCard } from './activity-card';
import { describeResult } from './activity-display';

const call = (
  id: string,
  extra: Partial<ToolCallResponse> = {},
): ToolCallResponse => ({
  id,
  requestId: `request-${id}`,
  tool: 'add_job',
  result: 'added',
  error: null,
  token: { name: 'Laptop', last4: 'wxyz' },
  job: { id: 'job1', title: 'Backend Engineer', company: 'Acme' },
  createdAt: '2026-12-26T06:00:00.000Z',
  ...extra,
});

const writeText = jest.fn();

describe('ActivityCard', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
    writeText.mockReset().mockResolvedValue(undefined);
    Object.assign(navigator, { clipboard: { writeText } });
  });
  afterEach(() => mock.restore());

  const show = async (
    items: ToolCallResponse[],
    nextCursor: string | null = null,
  ) => {
    mock.onGet('/tool-calls').replyOnce(200, { items, nextCursor });
    render(<ActivityCard />);
    const list = await screen.findByRole('list', { name: 'Recent activity' });
    return within(list)
      .getAllByRole('listitem')
      .map((row) => within(row));
  };
  const click = (name: string | RegExp) =>
    fireEvent.click(screen.getByRole('button', { name }));

  it('says so when there are no calls', async () => {
    mock.onGet('/tool-calls').reply(200, { items: [], nextCursor: null });
    render(<ActivityCard />);
    expect(await screen.findByText('No activity yet')).toBeInTheDocument();
  });

  it('shows what was done, to which job, by which token', async () => {
    const [added, failed, duplicate] = await show([
      call('a'),
      call('b', {
        tool: 'get_job',
        result: 'failed',
        error: 'Job not found.',
        job: null,
      }),
      call('c', { result: 'possible_duplicate', job: null }),
    ]);

    expect(added.getByText('Add a job')).toBeInTheDocument();
    expect(added.getByText('Added')).toBeInTheDocument();
    expect(added.getByText('Laptop')).toBeInTheDocument();
    expect(added.getByText(/^26 Dec 2026/)).toBeInTheDocument();
    expect(
      added.getByRole('link', { name: 'Backend Engineer, Acme' }),
    ).toHaveAttribute('href', '/jobs/job1');
    expect(failed.getByText('Failed')).toBeInTheDocument();
    expect(failed.getByText('Job not found.')).toBeInTheDocument();
    expect(failed.queryByRole('link')).not.toBeInTheDocument();
    expect(duplicate.getByText(/^Not saved/)).toBeInTheDocument();
  });

  it('opens the details and copies the request id', async () => {
    await show([call('a')]);
    expect(screen.queryByText('request-a')).not.toBeInTheDocument();

    click(/^Details of Add a job/);
    expect(screen.getByText('add_job')).toBeInTheDocument();
    expect(screen.getByText('wxyz')).toBeInTheDocument();
    click('Copy id');

    expect(await screen.findByText('Copied')).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith('request-a');
  });

  it('selects the id when the browser refuses to copy', async () => {
    writeText.mockRejectedValue(new Error('denied'));
    await show([call('a')]);
    click(/^Details of/);
    click('Copy id');

    expect(await screen.findByText(/didn't allow it/)).toBeInTheDocument();
    expect(String(window.getSelection())).toBe('request-a');
  });

  it('adds older calls below, and can try again', async () => {
    await show([call('a')], 'a');
    mock.onGet('/tool-calls').networkErrorOnce();
    click('Show more');
    expect(await screen.findByText(/Network error/)).toBeInTheDocument();

    mock
      .onGet('/tool-calls')
      .replyOnce(200, { items: [call('b')], nextCursor: null });
    click('Show more');

    await waitFor(() =>
      expect(screen.getAllByRole('listitem')).toHaveLength(2),
    );
    expect(mock.history.get.at(-1)?.params).toEqual({ cursor: 'a' });
    expect(screen.queryByText(/Network error/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Show more' }),
    ).not.toBeInTheDocument();
  });

  it('offers a retry when loading fails', async () => {
    mock.onGet('/tool-calls').networkErrorOnce();
    mock.onGet('/tool-calls').reply(200, { items: [], nextCursor: null });
    render(<ActivityCard />);
    await screen.findByText(/Network error/);

    click('Try again');
    expect(await screen.findByText('No activity yet')).toBeInTheDocument();
  });
});

describe('describeResult', () => {
  it.each([
    ['found 3', '3 found'],
    ['APPLIED', 'Applied'],
    ['already_saved', 'Already saved'],
    ['something new', 'something new'],
  ])('%s is shown as %s', (result, label) => {
    expect(describeResult(result).label).toBe(label);
  });
});
