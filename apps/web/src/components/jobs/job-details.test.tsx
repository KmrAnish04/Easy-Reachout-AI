import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import type { JobResponse } from '@easy-reachout-ai/shared';
import { api } from '@/lib/axios';
import { JobDetails } from './job-details';

const replace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

const JOB: JobResponse = {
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
    { type: 'EMAIL', value: 'hr@acme.test', note: 'Add the job ID' },
    { type: 'LINK', value: 'https://acme.test/1', note: null },
    { type: 'DM', value: '@priya', note: null },
  ],
  addedBy: 'USER',
  createdAt: '2026-12-25T10:00:00.000Z',
  experienceMin: 0,
  experienceMax: 2,
  salary: null,
  skills: ['Node.js'],
  postUrl: null,
  description: 'Line one\nLine two',
  notes: null,
  people: [
    {
      name: 'Priya',
      role: 'RECRUITER',
      email: 'priya@acme.test',
      phone: null,
      profileUrl: null,
    },
  ],
  statusChanges: [
    {
      fromStatus: null,
      toStatus: 'SAVED',
      changedAt: '2026-12-25T10:00:00.000Z',
    },
  ],
  updatedAt: '2026-12-25T10:00:00.000Z',
};

let mock: MockAdapter;
beforeEach(() => {
  mock = new MockAdapter(api);
  mock.onGet('/jobs/job1').reply(200, JOB);
  replace.mockReset();
});
afterEach(() => mock.restore());

const heading = () => screen.findByRole('heading', { level: 1 });

describe('JobDetails', () => {
  it('shows what is set and leaves out the rest', async () => {
    render(<JobDetails id="job1" />);
    expect(await heading()).toHaveTextContent('Backend developer');
    expect(screen.getByText('0 to 2 years')).toBeVisible();
    expect(screen.getByRole('link', { name: 'priya@acme.test' })).toBeVisible();
    expect(screen.queryByText('Salary')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Edit' })).toHaveAttribute(
      'href',
      '/jobs/job1/edit',
    );
  });

  it('has a button for each way to apply that leads somewhere', async () => {
    render(<JobDetails id="job1" />);
    await heading();
    const ways = within(screen.getByRole('list', { name: 'Ways to apply' }));
    expect(ways.getAllByRole('link')).toHaveLength(2);
    expect(
      ways.getByRole('link', { name: 'Write email: hr@acme.test' }),
    ).toHaveAttribute('href', 'mailto:hr@acme.test');
    const link = ways.getByRole('link', { name: /^Open link/ });
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(ways.getByText('Add the job ID')).toBeVisible();
  });

  it('adds a status change to the history', async () => {
    mock.onPatch('/jobs/job1/status').reply(200, {
      ...JOB,
      status: 'APPLIED',
      statusChanges: [
        ...JOB.statusChanges,
        {
          fromStatus: 'SAVED',
          toStatus: 'APPLIED',
          changedAt: '2026-12-26T10:00:00.000Z',
        },
      ],
    });
    render(<JobDetails id="job1" />);
    await heading();
    fireEvent.click(screen.getByRole('button', { name: /^Status of/ }));
    fireEvent.click(
      await screen.findByRole('menuitemradio', { name: 'Applied' }),
    );
    await waitFor(() =>
      expect(
        within(
          screen.getByRole('list', { name: 'Status history', hidden: true }),
        )
          .getAllByRole('listitem', { hidden: true })
          .map((item) => item.textContent),
      ).toEqual([
        expect.stringMatching(/^Changed toApplied/),
        expect.stringMatching(/^Added asSaved/),
      ]),
    );
  });

  it('deletes only after asking, and stays put when that fails', async () => {
    mock.onDelete('/jobs/job1').replyOnce(500);
    mock.onDelete('/jobs/job1').reply(204);
    render(<JobDetails id="job1" />);
    await heading();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    const confirm = await screen.findByRole('button', { name: 'Delete job' });
    expect(mock.history.delete).toHaveLength(0);

    fireEvent.click(confirm);
    expect(await screen.findByText(/Something went wrong/)).toBeVisible();
    expect(replace).not.toHaveBeenCalled();

    fireEvent.click(confirm);
    await waitFor(() => expect(replace).toHaveBeenCalledWith('/jobs'));
  });

  it('shows a notice once, not again after a reload', async () => {
    window.history.replaceState(null, '', '/jobs/job1?notice=added');
    render(<JobDetails id="job1" notice="Job added" />);
    expect(await screen.findByText('Job added')).toBeVisible();
    expect(window.location.search).toBe('');
  });

  it("says so when the job isn't there", async () => {
    mock.onGet('/jobs/nope').reply(404, { message: 'Job not found' });
    render(<JobDetails id="nope" />);
    expect(await screen.findByText('Job not found')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Back to jobs' })).toBeVisible();
  });
});
