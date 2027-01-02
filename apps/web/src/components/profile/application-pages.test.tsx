import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import MockAdapter from 'axios-mock-adapter';
import {
  profileFactSchemas,
  type ProfileFacts,
  type ProfileSectionOverview,
} from '@easy-reachout-ai/shared';
import { api } from '@/lib/axios';
import { describeSponsorship } from '@/lib/profile-display';
import { DemographicsPanel } from './demographics-panel';
import { toEntryInput } from './entry-fields';
import { FactsPanel } from './facts-form';
import { ScreeningPanel } from './screening-panel';
import { SimpleListPanel } from './simple-list-panel';
import { StartCard } from './start-card';

let mock: MockAdapter;
beforeEach(() => {
  mock = new MockAdapter(api);
  window.matchMedia = jest.fn().mockReturnValue({
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
  });
});
afterEach(() => mock.restore());

/** A section with these answers, and everything else not answered. */
const load = <S extends keyof ProfileFacts>(
  section: S,
  answers: Partial<ProfileFacts[S]> = {},
) => {
  mock.onGet('/profile/sections').reply(200, {
    sections: {
      [section]: { ...profileFactSchemas[section].parse({}), ...answers },
    },
  });
  mock.onPatch(`/profile/${section}`).reply(200, {});
};
const loadList = (section: string, entries: object[]) =>
  mock.onGet('/profile/sections').reply(200, {
    sections: { [section]: entries },
  });
const bodyOf = (method: 'post' | 'patch') =>
  JSON.parse(mock.history[method][0].data as string) as unknown;
const click = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const save = async () => {
  click('Save changes');
  await waitFor(() => expect(mock.history.patch).toHaveLength(1));
  return bodyOf('patch');
};

describe('FactsPanel', () => {
  it('sends only the contact fields that changed', async () => {
    load('contact', { legalFirstName: 'Priya', city: 'Pune' });
    render(<FactsPanel section="contact" />);
    expect(await screen.findByLabelText('Legal first name')).toHaveValue(
      'Priya',
    );
    type('City', '');
    type('Country', 'IN');
    expect(await save()).toEqual({ city: '', country: 'IN' });
    expect(await screen.findByText('Saved')).toBeInTheDocument();
  });

  it('says which contact field is wrong', async () => {
    load('contact');
    render(<FactsPanel section="contact" />);
    await screen.findByLabelText('Phone');
    type('Phone', 'call me');
    click('Save changes');
    expect(
      await screen.findByText('Enter a valid phone number'),
    ).toBeInTheDocument();
    expect(mock.history.patch).toHaveLength(0);
  });

  it('keeps "no" and "not answered" apart in preferences', async () => {
    load('preferences', { willingToRelocate: false, willingToBeOnCall: true });
    render(<FactsPanel section="preferences" />);
    const answer = async (question: string, name: string) =>
      (await screen.findByRole('radiogroup', { name: question })).querySelector(
        `[role=radio][aria-checked=true]`,
      )?.textContent === name;
    expect(await answer('Willing to relocate?', 'No')).toBe(true);
    expect(await answer('On call?', 'Yes')).toBe(true);
    expect(await answer('Night or rotating shifts?', 'Not answered')).toBe(
      true,
    );

    fireEvent.click(screen.getAllByRole('radio', { name: 'No' })[0]);
    fireEvent.click(screen.getAllByRole('radio', { name: 'Not answered' })[1]);
    fireEvent.click(screen.getByRole('checkbox', { name: 'Remote' }));
    type('Notice period (days)', '0');
    type('Companies', 'Acme, Inc.');
    fireEvent.blur(screen.getByLabelText('Companies'));
    expect(await save()).toEqual({
      willingToDoShifts: false,
      willingToBeOnCall: '',
      workModes: ['REMOTE'],
      noticePeriodDays: 0,
      companiesToAvoid: ['Acme, Inc.'],
    });
  });

  it('reads amounts with commas', () => {
    const fields = [{ name: 'pay', label: 'Pay', kind: 'amount' as const }];
    const read = (pay: string) => toEntryInput(fields, { pay }).pay;
    expect(read('22,00,000')).toBe(2_200_000);
    expect(read('2,200,000.50')).toBe(2_200_000.5);
    expect(read('')).toBe('');
    expect(read('2,50')).toBeNaN();
    expect(read('20 lakh')).toBeNaN();
  });
});

describe('ScreeningPanel', () => {
  it('opens details on request and saves the answer', async () => {
    load('screening', { backgroundCheckDetails: 'Ask me first' });
    render(<ScreeningPanel />);
    expect(
      await screen.findByLabelText(
        'Details: Do you agree to a background check?',
      ),
    ).toHaveValue('Ask me first');
    click('Add details: Are you over 18?');
    const details = screen.getByLabelText('Details: Are you over 18?');
    expect(details).toHaveFocus();
    fireEvent.change(details, { target: { value: 'Yes, 24' } });
    fireEvent.click(screen.getAllByRole('radio', { name: 'Yes' })[0]);
    expect(await save()).toEqual({ isOver18: true, over18Details: 'Yes, 24' });
  });
});

describe('DemographicsPanel', () => {
  it('replaces an answer with "prefer not to say"', async () => {
    load('demographics', {
      gender: 'Woman',
      declinedDemographics: ['ETHNICITY'],
    });
    render(<DemographicsPanel />);
    expect(await screen.findByLabelText('Ethnicity')).toBeDisabled();
    fireEvent.click(
      screen.getByRole('checkbox', { name: 'Prefer not to say: Gender' }),
    );
    expect(screen.getByLabelText('Gender')).toHaveValue('');
    fireEvent.click(
      screen.getAllByRole('radio', { name: 'Prefer not to say' })[0],
    );
    expect(await save()).toEqual({
      gender: '',
      declinedDemographics: ['ETHNICITY', 'GENDER', 'VETERAN'],
    });
  });

  it('takes back "prefer not to say" when answered', async () => {
    load('demographics', { declinedDemographics: ['DISABILITY'] });
    render(<DemographicsPanel />);
    await screen.findByLabelText('Gender');
    fireEvent.click(screen.getAllByRole('radio', { name: 'No' })[1]);
    expect(await save()).toEqual({
      hasDisability: false,
      declinedDemographics: [],
    });
  });
});

describe('application lists', () => {
  it('asks for a name only for other links, and drops it after', async () => {
    loadList('links', []);
    mock.onPost('/profile/links').reply(201, {});
    render(<SimpleListPanel section="links" />);
    await screen.findByText('No links yet');
    click('Add link');
    expect(screen.queryByLabelText('Name')).toBeNull();
    type('Type', 'OTHER');
    type('Name', 'Blog');
    type('Type', 'GITHUB');
    expect(screen.queryByLabelText('Name')).toBeNull();
    type('Link', 'https://github.com/example');
    click('Add');
    await waitFor(() => expect(mock.history.post).toHaveLength(1));
    expect(bodyOf('post')).toEqual({
      type: 'GITHUB',
      label: '',
      url: 'https://github.com/example',
    });
  });

  it('needs a country, and shows what was answered', async () => {
    loadList('work_authorization', [
      {
        id: 'w1',
        country: 'IN',
        status: 'CITIZEN',
        visaType: null,
        expiryDate: null,
        needsSponsorshipNow: false,
        needsSponsorshipLater: false,
      },
    ]);
    render(<SimpleListPanel section="work_authorization" />);
    expect(
      await screen.findByText('Citizen. No sponsorship needed, now or later'),
    ).toBeInTheDocument();
    click('Add country');
    click('Add');
    expect(await screen.findByText('Choose a country')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Country')).toHaveFocus());
    expect(mock.history.post).toHaveLength(0);
  });
});

it.each([
  [null, null, 'Sponsorship not answered'],
  [true, true, 'Needs sponsorship, now and later'],
  [false, true, 'No sponsorship needed now, but needed later'],
  [true, false, 'Needs sponsorship now, but not later'],
  [false, null, 'No sponsorship needed now'],
  [null, false, 'No sponsorship needed later'],
])('describes sponsorship %s, %s', (now, later, text) => {
  expect(
    describeSponsorship({
      needsSponsorshipNow: now,
      needsSponsorshipLater: later,
    }),
  ).toBe(text);
});

describe('StartCard', () => {
  const links = () =>
    screen.queryAllByRole('link').map((link) => link.getAttribute('href'));
  const overview = (
    contact: string[],
    entries: number,
    preferences: string[],
  ): ProfileSectionOverview[] => [
    { section: 'contact', answered: 0, missing: contact },
    { section: 'links', entries },
    { section: 'work_authorization', entries },
    { section: 'preferences', answered: 0, missing: preferences },
  ];

  it('links to what is left, then goes away', () => {
    const timing = ['noticePeriodDays', 'earliestStart'];
    const { rerender, container } = render(
      <StartCard sections={overview(['phone'], 0, timing)} />,
    );
    expect(links()).toEqual([
      '/profile/contact',
      '/profile/links',
      '/profile/work-authorization',
      '/profile/preferences',
    ]);
    rerender(<StartCard sections={overview(['street'], 0, timing)} />);
    expect(links()).not.toContain('/profile/contact');
    rerender(
      <StartCard sections={overview(['street'], 1, ['noticePeriodDays'])} />,
    );
    expect(container).toBeEmptyDOMElement();
  });
});
