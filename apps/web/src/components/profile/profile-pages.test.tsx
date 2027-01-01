import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import { api } from '@/lib/axios';
import { OverviewProvider } from './overview-context';
import { ProfileOverviewPanel } from './profile-overview';
import { SimpleListPanel } from './simple-list-panel';
import { SkillsPanel } from './skills-panel';
import { WorkEditor } from './work-editor';

const push = jest.fn();
jest.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));

const job = {
  id: 'j1',
  company: 'Nimbus',
  title: 'Engineer',
  jobType: null,
  location: null,
  workMode: null,
  startDate: '2024-07-01',
  endDate: null,
  isCurrent: true,
  description: null,
  reasonForLeaving: null,
  skillIds: ['s1'],
  highlights: [],
};
const skill = {
  id: 's1',
  name: 'Docker',
  category: 'TOOL',
  level: 'ADVANCED',
  yearsOverride: null,
  experienceIds: ['j1'],
  projectIds: [],
  years: 2.5,
  internshipYears: 0,
  jobsMissingDates: [],
  lastUsed: '2024-12-31',
};

let mock: MockAdapter;
beforeEach(() => {
  push.mockReset();
  mock = new MockAdapter(api);
});
afterEach(() => mock.restore());

const sections = (content: object) =>
  mock.onGet('/profile/sections').reply(200, { sections: content });
const bodyOf = (method: 'post' | 'patch', index = 0) =>
  JSON.parse(mock.history[method][index].data as string) as unknown;
const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('ProfileOverviewPanel', () => {
  it('says what is answered and what is missing', async () => {
    mock.onGet('/profile').reply(200, {
      notAllowed: [],
      sections: [
        { section: 'summary', answered: 1, missing: ['headline'] },
        { section: 'skills', entries: 1 },
        { section: 'languages', entries: 0 },
        { section: 'contact', answered: 9, missing: ['street'] },
      ],
    });
    sections({
      contact: { legalFirstName: 'Priya', legalLastName: 'S' },
      summary: {
        headline: null,
        summary: 'Hi',
        years: 4,
        internshipYears: 0,
        jobsMissingDates: [],
        currentJobs: [],
      },
    });
    render(
      <OverviewProvider>
        <ProfileOverviewPanel />
      </OverviewProvider>,
    );

    const summary = await screen.findByRole('link', { name: /Summary/ });
    expect(summary).toHaveTextContent('1 of 2');
    expect(summary).toHaveTextContent('Missing: headline');
    expect(screen.getByRole('link', { name: /Skills/ })).toHaveTextContent(
      '1 entry',
    );
    expect(screen.getByRole('link', { name: /Languages/ })).toHaveTextContent(
      'Nothing yet',
    );
    // Its page comes in the next step, so there's nothing to link to.
    expect(screen.getByText('Missing: street')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Contact/ })).toBeNull();
    expect(await screen.findByText('4 years')).toBeInTheDocument();
  });
});

describe('SimpleListPanel', () => {
  const show = async (languages: object[]) => {
    sections({ languages });
    render(<SimpleListPanel section="languages" />);
    await screen.findByText('Your languages');
  };
  const hindi = { id: 'h', name: 'Hindi', level: 'NATIVE' };
  const english = { id: 'e', name: 'English', level: null };

  it('asks for what is required before sending anything', async () => {
    await show([]);
    click('Add language');
    click('Add');
    expect(await screen.findByText('Enter a language')).toBeInTheDocument();
    expect(mock.history.post).toHaveLength(0);
  });

  it('adds an entry and shows it', async () => {
    await show([]);
    mock.onPost('/profile/languages').reply(201, hindi);
    sections({ languages: [hindi] });
    click('Add language');
    type('Language', 'Hindi');
    click('Add');

    expect(await screen.findByText('Hindi')).toBeInTheDocument();
    expect(bodyOf('post')).toEqual({ name: 'Hindi', level: '' });
    expect(screen.queryByRole('form')).toBeNull();
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Add language' }),
      ).toHaveFocus(),
    );
  });

  it('sends only what changed', async () => {
    await show([hindi]);
    mock.onPatch('/profile/languages/h').reply(200, hindi);
    click('Edit Hindi');
    type('Level', 'FLUENT');
    click('Save');
    await waitFor(() => expect(mock.history.patch).toHaveLength(1));
    expect(bodyOf('patch')).toEqual({ level: 'FLUENT' });
  });

  it('keeps the form open when the API refuses', async () => {
    await show([hindi]);
    mock
      .onPost('/profile/languages')
      .reply(409, { message: 'Language is already in your profile' });
    click('Add language');
    type('Language', 'hindi');
    click('Add');
    expect(
      await screen.findByText('Language is already in your profile'),
    ).toBeInTheDocument();
    expect(screen.getByLabelText('Language')).toHaveValue('hindi');
  });

  it('asks before another entry replaces unsaved changes', async () => {
    const confirm = jest.spyOn(window, 'confirm').mockReturnValue(false);
    await show([hindi, english]);
    click('Edit Hindi');
    type('Language', 'Hindustani');
    click('Edit English');
    expect(confirm).toHaveBeenCalled();
    expect(screen.getByLabelText('Language')).toHaveValue('Hindustani');
    confirm.mockRestore();
  });

  it('moves and deletes from the menu', async () => {
    await show([hindi, english]);
    mock.onPatch('/profile/languages/e/position').reply(200, []);
    mock.onDelete('/profile/languages/h').reply(204);

    const choose = async (entry: string, item: string) => {
      click(`More for ${entry}`);
      fireEvent.click(await screen.findByRole('menuitem', { name: item }));
    };
    await choose('English', 'Move up');
    await waitFor(() => expect(mock.history.patch).toHaveLength(1));
    expect(bodyOf('patch')).toEqual({ position: 0 });

    await choose('Hindi', 'Delete');
    const dialog = await screen.findByRole('alertdialog');
    expect(mock.history.delete).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(mock.history.delete).toHaveLength(1));
  });
});

describe('SkillsPanel', () => {
  it('shows years and proof, and links a skill to a job', async () => {
    const go = {
      ...skill,
      id: 's2',
      name: 'Go',
      experienceIds: [],
      years: null,
      lastUsed: null,
    };
    sections({ skills: [skill, go], experience: [job], projects: [] });
    mock.onPatch('/profile/skills/s2').reply(200, go);
    render(<SkillsPanel />);

    const row = async (name: string) =>
      within((await screen.findByText(name)).closest('li') as HTMLElement);
    expect((await row('Docker')).getByText('2.5 years')).toBeInTheDocument();
    expect((await row('Docker')).getByText(/1 job/)).toBeInTheDocument();
    expect((await row('Go')).getByText('No proof yet')).toBeInTheDocument();

    click('Edit Go');
    fireEvent.click(screen.getByRole('checkbox', { name: /Engineer/ }));
    click('Save');
    await waitFor(() => expect(mock.history.patch).toHaveLength(1));
    expect(bodyOf('patch')).toEqual({ experienceIds: ['j1'] });
  });
});

describe('WorkEditor', () => {
  const addJob = async () => {
    sections({ experience: [], skills: [skill] });
    mock.onGet('/profile/skills').reply(200, [skill]);
    render(<WorkEditor section="experience" />);
    fireEvent.change(await screen.findByLabelText('Job title'), {
      target: { value: 'Engineer' },
    });
    type('Company', 'Nimbus');
    type('Skills', 'docker, Go,');
    click('Add highlight');
    type('Highlight 1', 'Made it fast');
  };

  it('adds new skills, then the job, then its highlights', async () => {
    await addJob();
    mock.onPost('/profile/skills').reply(201, { ...skill, id: 's2' });
    mock.onPost('/profile/experience').reply(201, job);
    mock
      .onPost('/profile/experience/j1/highlights')
      .reply(201, { id: 'h1', text: 'Made it fast' });
    click('Add job');

    await waitFor(() =>
      expect(push).toHaveBeenCalledWith('/profile/experience'),
    );
    expect(bodyOf('post', 0)).toEqual({ name: 'Go' });
    expect(bodyOf('post', 1)).toMatchObject({
      title: 'Engineer',
      skillIds: ['s1', 's2'],
    });
    expect(bodyOf('post', 2)).toEqual({ text: 'Made it fast' });
  });

  it('does not add the job twice when its highlights fail', async () => {
    await addJob();
    mock.onPost('/profile/skills').reply(201, { ...skill, id: 's2' });
    mock.onPost('/profile/experience').reply(201, job);
    mock.onPatch('/profile/experience/j1').reply(200, job);
    mock.onPost('/profile/experience/j1/highlights').replyOnce(500);
    mock
      .onPost('/profile/experience/j1/highlights')
      .reply(201, { id: 'h1', text: 'Made it fast' });

    click('Add job');
    expect(await screen.findByText(/Something went wrong/)).toBeInTheDocument();
    expect(push).not.toHaveBeenCalled();
    click('Add job');
    await waitFor(() => expect(push).toHaveBeenCalled());

    const added = mock.history.post.filter(
      ({ url }) => url === '/profile/experience',
    );
    expect(added).toHaveLength(1);
  });

  it('clears the end date of a current job', async () => {
    sections({
      experience: [{ ...job, isCurrent: false, endDate: '2025-01-31' }],
      skills: [skill],
    });
    mock.onPatch('/profile/experience/j1').reply(200, job);
    render(<WorkEditor section="experience" id="j1" />);
    fireEvent.click(
      await screen.findByRole('checkbox', { name: 'I work here now' }),
    );
    expect(screen.getByLabelText('End date')).toBeDisabled();
    click('Save changes');
    await waitFor(() => expect(push).toHaveBeenCalled());
    expect(bodyOf('patch')).toEqual({ endDate: '', isCurrent: true });
  });
});
