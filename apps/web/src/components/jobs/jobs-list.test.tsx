import { useSyncExternalStore } from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import type { JobListItem } from '@easy-reachout-ai/shared';
import { api } from '@/lib/axios';
import { getToday } from '@/lib/today';
import { JobsList } from './jobs-list';

// Like Next.js, follows changes made with `history.replaceState`.
jest.mock('next/navigation', () => ({
  useSearchParams: () =>
    new URLSearchParams(
      useSyncExternalStore(
        (notify) => {
          window.addEventListener('replaced', notify);
          return () => window.removeEventListener('replaced', notify);
        },
        () => window.location.search,
      ),
    ),
}));

const JOB: JobListItem = {
  id: 'job1',
  title: 'Backend developer',
  company: 'Acme',
  location: 'Pune',
  workMode: 'REMOTE',
  jobType: null,
  source: 'LINKEDIN',
  status: 'SAVED',
  deadline: null,
  appliedDate: null,
  nextStep: null,
  nextStepDate: null,
  applyMethods: [
    { type: 'EMAIL', value: 'hr@acme.test', note: null },
    { type: 'EMAIL', value: 'jobs@acme.test', note: null },
  ],
  addedBy: 'USER',
  createdAt: '2026-12-25T10:00:00.000Z',
};

let mock: MockAdapter;
let jobs: JobListItem[];
let followUps: JobListItem[];
let total: number | undefined;
let isDown: boolean;
const replaceState = window.history.replaceState.bind(window.history);

/** The query strings of the requests for the list itself. */
const queries = () =>
  mock.history.get
    .map(({ params }) => params as URLSearchParams)
    .filter((params) => !params.has('dueBy'))
    .map(String);

beforeEach(() => {
  jobs = [JOB];
  followUps = [];
  total = undefined;
  isDown = false;
  replaceState(null, '', '/jobs');
  jest.spyOn(window.history, 'replaceState').mockImplementation((...args) => {
    replaceState(...args);
    window.dispatchEvent(new Event('replaced'));
  });
  mock = new MockAdapter(api);
  mock.onGet('/jobs').reply(({ params }) => {
    if (isDown) return [500];
    const items = (params as URLSearchParams).has('dueBy') ? followUps : jobs;
    return [
      200,
      { items, total: total ?? items.length, page: 1, pageSize: 20 },
    ];
  });
});
afterEach(() => {
  mock.restore();
  jest.restoreAllMocks();
});

const table = async () => within(await screen.findByRole('table'));

describe('JobsList', () => {
  it('shows a job with one icon for each way to apply', async () => {
    render(<JobsList />);
    const row = await table();
    expect(
      row.getByRole('link', { name: 'Backend developer' }),
    ).toHaveAttribute('href', '/jobs/job1');
    expect(row.getByText('LinkedIn')).toBeInTheDocument();
    expect(row.getAllByRole('img', { name: 'Email' })).toHaveLength(1);
    expect(screen.queryByText(/Follow-ups due/)).not.toBeInTheDocument();
  });

  it('marks only the jobs an agent added', async () => {
    jobs = [JOB, { ...JOB, id: 'job2', title: 'Tester', addedBy: 'AGENT' }];
    render(<JobsList />);
    const [, own, agents] = (await table()).getAllByRole('row');
    expect(within(own).queryByText('Added by agent')).not.toBeInTheDocument();
    expect(within(agents).getByText('Added by agent')).toBeInTheDocument();
  });

  it('filters by who added the job', async () => {
    render(<JobsList />);
    await table();
    fireEvent.click(screen.getByRole('button', { name: 'Added by' }));
    fireEvent.click(
      await screen.findByRole('menuitemcheckbox', { name: 'Agent' }),
    );
    await waitFor(() => expect(queries().at(-1)).toBe('addedBy=AGENT'));
    expect(window.location.search).toBe('?addedBy=AGENT');
  });

  it('loads with the filters in the address', async () => {
    replaceState(null, '', '/jobs?q=node&status=APPLIED&sort=title&order=asc');
    render(<JobsList />);
    await table();
    expect(queries()).toEqual(['q=node&status=APPLIED&sort=title&order=asc']);
    expect(screen.getByLabelText('Search jobs')).toHaveValue('node');
    expect(screen.getByLabelText('Sort by')).toHaveDisplayValue(
      'Title, A to Z',
    );
  });

  it('puts the search in the address, goes to page 1, and clears it', async () => {
    replaceState(null, '', '/jobs?page=2');
    render(<JobsList />);
    await table();
    const box = screen.getByLabelText('Search jobs');
    fireEvent.change(box, { target: { value: ' acme ' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(() => expect(queries().at(-1)).toBe('q=acme'));
    expect(window.location.search).toBe('?q=acme');

    fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
    await waitFor(() => expect(queries().at(-1)).toBe(''));
    expect(box).toHaveValue('');
  });

  it('changes a status in the row and checks follow-ups again', async () => {
    mock.onPatch('/jobs/job1/status').reply(() => {
      const updated = {
        ...JOB,
        status: 'APPLIED',
        nextStep: 'Follow up',
        nextStepDate: '2099-01-01',
      };
      return [200, updated];
    });
    render(<JobsList />);
    const row = await table();
    const before = mock.history.get.length;
    fireEvent.click(row.getByRole('button', { name: /^Status of/ }));
    fireEvent.click(
      await screen.findByRole('menuitemradio', { name: 'Applied' }),
    );

    expect(await row.findByText('Follow up')).toBeInTheDocument();
    expect(
      row.getByRole('button', {
        name: 'Status of Backend developer: Applied',
        hidden: true,
      }),
    ).toBeInTheDocument();
    expect(JSON.parse(mock.history.patch[0].data as string)).toEqual({
      status: 'APPLIED',
      today: getToday(),
    });
    await waitFor(() => expect(mock.history.get).toHaveLength(before + 1));
  });

  it('goes back to the saved status when the change fails', async () => {
    mock.onPatch('/jobs/job1/status').reply(500);
    render(<JobsList />);
    const row = await table();
    fireEvent.click(row.getByRole('button', { name: /^Status of/ }));
    fireEvent.click(
      await screen.findByRole('menuitemradio', { name: 'Offer' }),
    );
    expect(await row.findByText(/Something went wrong/)).toBeInTheDocument();
    expect(
      row.getByRole('button', {
        name: 'Status of Backend developer: Saved',
        hidden: true,
      }),
    ).toBeInTheDocument();
  });

  it('lists follow-ups due', async () => {
    followUps = [
      { ...JOB, nextStep: 'Call Priya', nextStepDate: '2020-01-02' },
      { ...JOB, id: 'job2', nextStep: 'Email HR', nextStepDate: getToday() },
    ];
    render(<JobsList />);
    const due = within(
      await screen.findByRole('list', { name: 'Follow-ups due' }),
    );
    expect(due.getByText('Overdue, 2 Jan 2020')).toBeInTheDocument();
    expect(due.getByText('Today')).toBeInTheDocument();
  });

  it('tells an empty tracker from a search with no matches', async () => {
    jobs = [];
    render(<JobsList />);
    expect(await screen.findByText('No jobs yet')).toBeInTheDocument();
    expect(screen.queryByLabelText('Search jobs')).not.toBeInTheDocument();

    act(() => window.history.replaceState(null, '', '/jobs?q=zzz'));
    expect(await screen.findByText('No jobs match')).toBeInTheDocument();
  });

  it('keeps the search box while a cleared search loads', async () => {
    replaceState(null, '', '/jobs?q=zzz');
    jobs = [];
    render(<JobsList />);
    await screen.findByText('No jobs match');
    mock.onGet('/jobs').reply(() => new Promise(() => {}));
    act(() => window.history.replaceState(null, '', '/jobs'));
    expect(screen.getByLabelText('Search jobs')).toBeInTheDocument();
    expect(screen.queryByText('No jobs yet')).not.toBeInTheDocument();
  });

  it('loads again when a status changes during a load', async () => {
    mock.onPatch('/jobs/job1/status').reply(200, { ...JOB, status: 'OFFER' });
    render(<JobsList />);
    const row = await table();
    mock.onGet('/jobs').reply(() => new Promise(() => {}));
    act(() => window.history.replaceState(null, '', '/jobs?q=a'));
    await waitFor(() => expect(queries()).toHaveLength(2));
    fireEvent.click(row.getByRole('button', { name: /^Status of/ }));
    fireEvent.click(
      await screen.findByRole('menuitemradio', { name: 'Offer' }),
    );
    await waitFor(() => expect(queries()).toEqual(['', 'q=a', 'q=a']));
  });

  it('keeps the filters in the links to other pages', async () => {
    replaceState(null, '', '/jobs?status=SAVED');
    total = 45;
    render(<JobsList />);
    expect(await screen.findByText('Page 1 of 3')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Next' })).toHaveAttribute(
      'href',
      '/jobs?status=SAVED&page=2',
    );
  });

  it('can try again after a failed load', async () => {
    isDown = true;
    render(<JobsList />);
    const retry = await screen.findByRole('button', { name: 'Try again' });
    isDown = false;
    fireEvent.click(retry);
    await table();
    expect(retry).not.toBeInTheDocument();
  });
});
