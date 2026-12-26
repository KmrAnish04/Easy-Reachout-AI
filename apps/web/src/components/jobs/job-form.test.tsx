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
import { getToday } from '@/lib/today';
import { EditJob } from './edit-job';
import { JobForm } from './job-form';

const replace = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ replace }) }));

const JOB: JobResponse = {
  id: 'job1',
  title: 'Backend developer',
  company: 'Acme',
  location: null,
  workMode: 'REMOTE',
  jobType: null,
  source: 'OTHER',
  status: 'SAVED',
  deadline: null,
  appliedDate: null,
  nextStep: null,
  nextStepDate: null,
  applyMethods: [{ type: 'EMAIL', value: 'hr@acme.test', note: null }],
  createdAt: '2026-12-25T00:00:00.000Z',
  experienceMin: 0,
  experienceMax: null,
  salary: null,
  skills: ['Node.js'],
  postUrl: null,
  description: null,
  notes: null,
  people: [],
  statusChanges: [],
  updatedAt: '2026-12-25T00:00:00.000Z',
};

let mock: MockAdapter;
beforeEach(() => {
  mock = new MockAdapter(api);
  replace.mockReset();
});
afterEach(() => mock.restore());

const field = (label: string) => screen.getByLabelText<HTMLInputElement>(label);
const type = (element: HTMLElement, value: string) =>
  fireEvent.change(element, { target: { value } });
const press = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));
const row = (name: string) => within(screen.getByRole('group', { name }));
const sent = (method: 'post' | 'patch') =>
  mock.history[method].map(
    ({ data }) => JSON.parse(data as string) as Record<string, unknown>,
  );

describe('adding a job', () => {
  it('sends only a title when that is all there is', async () => {
    mock.onPost('/jobs').reply(201, JOB);
    render(<JobForm />);
    type(field('Job title'), 'Backend developer');
    press('Add job');

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith('/jobs/job1/edit?added=1'),
    );
    expect(sent('post')).toEqual([
      expect.objectContaining({
        title: 'Backend developer',
        company: null,
        workMode: null,
        experienceMin: null,
        status: 'SAVED',
        applyMethods: [],
        people: [],
        today: getToday(),
      }),
    ]);
  });

  it('sends two ways to apply, a person and skills', async () => {
    mock.onPost('/jobs').reply(201, JOB);
    render(<JobForm />);
    type(field('Job title'), 'Backend developer');

    press('Add a way to apply');
    type(row('Way to apply 1').getByLabelText('Link'), 'https://acme.test/1');
    press('Add another way to apply');
    type(row('Way to apply 2').getByLabelText('Type'), 'EMAIL');
    type(row('Way to apply 2').getByLabelText('Email address'), 'hr@acme.test');
    type(row('Way to apply 2').getByLabelText('Note'), 'Add the job ID');

    press('Add a person');
    type(row('Person 1').getByLabelText('Name'), 'Priya');

    type(field('Skills'), 'React, node.js, REACT,');
    type(field('Skills'), 'Go');
    fireEvent.keyDown(field('Skills'), { key: 'Enter' });
    type(field('Skills'), 'SQL');
    fireEvent.blur(field('Skills'));
    press('Remove node.js');
    press('Add job');

    await waitFor(() => expect(replace).toHaveBeenCalled());
    expect(sent('post')[0]).toMatchObject({
      skills: ['React', 'Go', 'SQL'],
      applyMethods: [
        { type: 'LINK', value: 'https://acme.test/1', note: null },
        { type: 'EMAIL', value: 'hr@acme.test', note: 'Add the job ID' },
      ],
      people: [{ name: 'Priya', role: 'RECRUITER', email: null }],
    });
  });

  it('shows what is wrong next to each field and sends nothing', async () => {
    render(<JobForm />);
    type(field('Experience from (years)'), '2.5');
    press('Add a way to apply');
    type(row('Way to apply 1').getByLabelText('Link'), 'acme.test');
    press('Add job');

    expect(await screen.findByText('Enter a job title')).toBeVisible();
    expect(screen.getByText('Use whole years')).toBeVisible();
    expect(screen.getByText(/Enter a full link/)).toBeVisible();
    await waitFor(() => expect(field('Job title')).toHaveFocus());

    type(field('Job title'), 'Backend developer');
    expect(screen.queryByText('Enter a job title')).not.toBeInTheDocument();
    expect(screen.getByText('Use whole years')).toBeVisible();
    expect(mock.history.post).toHaveLength(0);
  });

  it('keeps what was typed when saving fails', async () => {
    mock.onPost('/jobs').networkErrorOnce();
    mock.onPost('/jobs').reply(201, JOB);
    render(<JobForm />);
    type(field('Job title'), 'Backend developer');
    press('Add a way to apply');
    type(row('Way to apply 1').getByLabelText('Link'), 'https://acme.test/1');
    press('Add job');

    expect(await screen.findByText(/Network error/)).toBeVisible();
    expect(field('Job title')).toHaveValue('Backend developer');
    expect(row('Way to apply 1').getByLabelText('Link')).toHaveValue(
      'https://acme.test/1',
    );
    const leaving = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(leaving);
    expect(leaving.defaultPrevented).toBe(true);

    press('Add job');
    await waitFor(() => expect(replace).toHaveBeenCalledTimes(1));
  });

  it('takes the source from the link, but keeps one the user picked', () => {
    render(<JobForm />);
    const link = field('Link to the post');
    type(link, 'https://www.linkedin.com/jobs/view/1');
    expect(field('Source')).toHaveValue('LINKEDIN');
    type(link, 'https://www.naukri.com/1');
    expect(field('Source')).toHaveValue('NAUKRI');
    type(link, 'https://acme.test/1');
    expect(field('Source')).toHaveValue('');
    type(field('Source'), 'REFERRAL');
    type(link, 'https://www.linkedin.com/jobs/view/1');
    expect(field('Source')).toHaveValue('REFERRAL');
  });
});

describe('editing a job', () => {
  it('loads the job, saves it and shows what the API filled in', async () => {
    mock.onGet('/jobs/job1').reply(200, JOB);
    mock.onPatch('/jobs/job1').reply(200, {
      ...JOB,
      status: 'APPLIED',
      appliedDate: '2026-12-26',
      nextStep: 'Follow up',
      nextStepDate: '2026-12-31',
    });
    render(<EditJob id="job1" wasAdded />);

    expect(await screen.findByText('Job added')).toBeVisible();
    expect(field('Experience from (years)')).toHaveValue('0');
    expect(row('Way to apply 1').getByLabelText('Email address')).toHaveValue(
      'hr@acme.test',
    );
    type(field('Status'), 'APPLIED');
    type(field('Company'), '');
    expect(screen.queryByText('Job added')).not.toBeInTheDocument();
    press('Save changes');

    expect(await screen.findByText('Changes saved')).toBeVisible();
    expect(sent('patch')[0]).toMatchObject({
      status: 'APPLIED',
      company: null,
      experienceMin: 0,
      applyMethods: JOB.applyMethods,
    });
    expect(field('Applied date')).toHaveValue('2026-12-26');
    expect(field('Next step')).toHaveValue('Follow up');
  });

  it('removes the right row', async () => {
    mock.onGet('/jobs/job1').reply(200, {
      ...JOB,
      applyMethods: [
        { type: 'EMAIL', value: 'hr@acme.test', note: null },
        { type: 'PHONE', value: '9876543210', note: null },
      ],
    });
    render(<EditJob id="job1" wasAdded={false} />);
    await screen.findByRole('group', { name: 'Way to apply 2' });
    press('Remove way to apply 1');
    expect(row('Way to apply 1').getByLabelText('Phone number')).toHaveValue(
      '9876543210',
    );
    expect(
      screen.queryByRole('group', { name: 'Way to apply 2' }),
    ).not.toBeInTheDocument();
  });

  it("says so when the job isn't there", async () => {
    mock.onGet('/jobs/nope').reply(404, { message: 'Job not found' });
    render(<EditJob id="nope" wasAdded={false} />);
    expect(await screen.findByText('Job not found')).toBeVisible();
  });
});
