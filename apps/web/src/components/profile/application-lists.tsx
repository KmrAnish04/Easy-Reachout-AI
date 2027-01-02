import type { ProfileEntry } from '@easy-reachout-ai/shared';
import { COUNTRY_LABELS, countryName } from '@/lib/countries';
import {
  describeSponsorship,
  formatMonth,
  joinParts,
  LINK_TYPE_LABELS,
  WORK_AUTHORIZATION_LABELS,
} from '@/lib/profile-display';
import { EntryText } from './entry-text';
import { ExpiryBadge } from './expiry-badge';
import type { SimpleList } from './simple-list-panel';

type ApplicationList =
  'links' | 'work_authorization' | 'saved_answers' | 'references';

const nameLink = ({ type, label }: ProfileEntry['links']) =>
  label ?? LINK_TYPE_LABELS[type];

/** The lists that application forms ask for. */
export const APPLICATION_LISTS: {
  [S in ApplicationList]: SimpleList<ProfileEntry[S]>;
} = {
  links: {
    title: 'Your links',
    addLabel: 'Add link',
    empty: {
      title: 'No links yet',
      description: 'Start with LinkedIn. Almost every form asks for it.',
    },
    deleteNote: 'Applications can no longer fill it in.',
    deleteTitle: (link) => `Delete your ${nameLink(link)} link?`,
    fields: [
      {
        name: 'type',
        label: 'Type',
        kind: 'select',
        options: LINK_TYPE_LABELS,
        required: true,
      },
      {
        name: 'label',
        label: 'Name',
        placeholder: 'Blog',
        description: 'Only for Other.',
        isShown: ({ type }) => type === 'OTHER',
      },
      {
        name: 'url',
        label: 'Link',
        kind: 'url',
        placeholder: 'https://',
        required: true,
        isWide: true,
      },
    ],
    nameOf: nameLink,
    renderEntry: (link) => (
      <EntryText title={nameLink(link)} lines={[link.url]} />
    ),
  },

  work_authorization: {
    title: 'Countries',
    addLabel: 'Add country',
    empty: {
      title: 'No countries yet',
      description: 'Start with the one you live in.',
    },
    deleteNote: 'Forms for jobs there go back to asking you.',
    fields: [
      {
        name: 'country',
        label: 'Country',
        kind: 'select',
        options: COUNTRY_LABELS,
        emptyError: 'Choose a country',
      },
      {
        name: 'status',
        label: 'Status',
        kind: 'select',
        options: WORK_AUTHORIZATION_LABELS,
      },
      {
        name: 'visaType',
        label: 'Visa type',
        description: 'Only if you have a visa.',
      },
      { name: 'expiryDate', label: 'Visa expires', kind: 'date' },
      {
        name: 'needsSponsorshipNow',
        label: 'Do you need sponsorship now?',
        kind: 'yesNo',
      },
      {
        name: 'needsSponsorshipLater',
        label: 'Will you need it later?',
        kind: 'yesNo',
      },
    ],
    nameOf: ({ country }) => countryName(country),
    renderEntry: (entry) => {
      const { country, status, visaType, expiryDate } = entry;
      return (
        <EntryText
          title={countryName(country)}
          badges={<ExpiryBadge day={expiryDate} />}
          lines={[
            joinParts(
              [
                status ? WORK_AUTHORIZATION_LABELS[status] : 'Status not set',
                describeSponsorship(entry),
              ],
              '. ',
            ),
            joinParts(
              [
                visaType && `Visa type: ${visaType}`,
                expiryDate && `Expires ${formatMonth(expiryDate)}`,
              ],
              '. ',
            ),
          ]}
        />
      );
    },
  },

  saved_answers: {
    title: 'Your answers',
    addLabel: 'Add answer',
    empty: {
      title: 'No answers yet',
      description: 'Try "Why are you leaving your current job?"',
    },
    deleteNote: '',
    deleteTitle: () => 'Delete this answer?',
    fields: [
      { name: 'question', label: 'Question', required: true, isWide: true },
      { name: 'answer', label: 'Answer', kind: 'textarea', isWide: true },
    ],
    nameOf: ({ question }) => question,
    renderEntry: ({ question, answer }) => (
      <EntryText title={question} lines={[]}>
        <p className="whitespace-pre-line text-muted-foreground">{answer}</p>
      </EntryText>
    ),
  },

  references: {
    title: 'Your references',
    addLabel: 'Add reference',
    empty: {
      title: 'No references yet',
      description: 'Most companies only ask near the end, so this can wait.',
    },
    deleteNote: 'Their contact details go too.',
    fields: [
      { name: 'name', label: 'Name', required: true },
      {
        name: 'relationship',
        label: 'How they know you',
        placeholder: 'Former manager',
      },
      { name: 'company', label: 'Company' },
      { name: 'email', label: 'Email', kind: 'email' },
      { name: 'phone', label: 'Phone', kind: 'tel' },
    ],
    nameOf: ({ name }) => name,
    renderEntry: ({ name, relationship, company, email, phone }) => (
      <EntryText
        title={name}
        lines={[joinParts([relationship, company]), joinParts([email, phone])]}
      />
    ),
  },
};
