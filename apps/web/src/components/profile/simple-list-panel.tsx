'use client';

import type { ReactNode } from 'react';
import type { ProfileEntry } from '@easy-reachout-ai/shared';
import { Badge } from '@/components/ui/badge';
import {
  ACHIEVEMENT_TYPE_LABELS,
  countOf,
  DAY_MS,
  describePeriod,
  EDUCATION_LEVEL_LABELS,
  formatMonth,
  joinParts,
  LANGUAGE_LEVEL_LABELS,
} from '@/lib/profile-display';
import { getToday } from '@/lib/today';
import type { FieldInfo } from './entry-fields';
import { EntryList } from './entry-list';
import { EntryText } from './entry-text';
import { LoadState } from './load-state';
import { SimpleEntryForm } from './simple-entry-form';
import { useSections } from './use-sections';

type SimpleSection =
  | 'target_roles'
  | 'education'
  | 'certifications'
  | 'achievements'
  | 'languages';

interface SimpleList<T> {
  title: string;
  description?: string;
  addLabel: string;
  empty: { title: string; description: string };
  deleteNote: string;
  fields: FieldInfo[];
  nameOf: (entry: T) => string;
  renderEntry: (entry: T, index: number) => ReactNode;
}

const url = (name: string, isWide = false): FieldInfo => ({
  name,
  label: 'Link',
  kind: 'url',
  placeholder: 'https://',
  isWide,
});

const nameEducation = ({
  degree,
  level,
  field,
  school,
}: ProfileEntry['education']) =>
  joinParts([degree ?? (level && EDUCATION_LEVEL_LABELS[level]), field]) ||
  school;

const LISTS: { [S in SimpleSection]: SimpleList<ProfileEntry[S]> } = {
  target_roles: {
    title: 'Roles you want',
    description: 'In order of priority. The first matters most.',
    addLabel: 'Add role',
    empty: {
      title: 'No roles yet',
      description: 'Add the job titles you are looking for.',
    },
    deleteNote:
      'Its headline and summary go with it. Your experience and skills stay.',
    fields: [
      { name: 'title', label: 'Role', required: true, isWide: true },
      {
        name: 'headline',
        label: 'Headline',
        isWide: true,
        description: 'Leave empty to use your general headline.',
      },
      {
        name: 'summary',
        label: 'Summary',
        kind: 'textarea',
        isWide: true,
        description: 'Leave empty to use your general summary.',
      },
    ],
    nameOf: ({ title }) => title,
    renderEntry: ({ title, headline, summary }, index) => (
      <EntryText
        title={`${index + 1}. ${title}`}
        lines={[
          headline ??
            (summary
              ? 'Uses your general headline'
              : 'Uses your general headline and summary'),
        ]}
      />
    ),
  },

  education: {
    title: 'Your education',
    addLabel: 'Add education',
    empty: {
      title: 'No education yet',
      description: 'Start with your latest degree.',
    },
    deleteNote: 'Its dates and grade go with it.',
    fields: [
      {
        name: 'level',
        label: 'Level',
        kind: 'select',
        options: EDUCATION_LEVEL_LABELS,
      },
      { name: 'school', label: 'School', required: true },
      { name: 'degree', label: 'Degree' },
      { name: 'field', label: 'Field' },
      { name: 'startDate', label: 'Start date', kind: 'date' },
      {
        name: 'endDate',
        label: 'End date',
        kind: 'date',
        description: 'If you are still studying, the expected one.',
      },
      { name: 'grade', label: 'Grade', placeholder: '8.4 or First class' },
      { name: 'gradeScale', label: 'Out of', placeholder: '10 or percent' },
    ],
    nameOf: nameEducation,
    renderEntry: (entry) => {
      const { school, grade, gradeScale, endDate } = entry;
      const title = nameEducation(entry);
      return (
        <EntryText
          title={title}
          badges={
            endDate &&
            endDate > getToday() && <Badge variant="secondary">Studying</Badge>
          }
          lines={[
            title !== school && school,
            joinParts(
              [
                describePeriod(entry),
                grade && describeGrade(grade, gradeScale),
              ],
              '. ',
            ),
          ]}
        />
      );
    },
  },

  certifications: {
    title: 'Your certifications',
    addLabel: 'Add certification',
    empty: {
      title: 'No certifications yet',
      description: 'Add the ones a recruiter would look for.',
    },
    deleteNote: 'Its dates and ID go with it.',
    fields: [
      { name: 'name', label: 'Name', required: true },
      { name: 'issuer', label: 'Issuer' },
      { name: 'issuedDate', label: 'Issued', kind: 'date' },
      {
        name: 'expiryDate',
        label: 'Expires',
        kind: 'date',
        description: 'Leave empty if it never does.',
      },
      { name: 'credentialId', label: 'Credential ID' },
      url('url'),
    ],
    nameOf: ({ name }) => name,
    renderEntry: ({ name, issuer, issuedDate, expiryDate, credentialId }) => (
      <EntryText
        title={name}
        badges={<ExpiryBadge day={expiryDate} />}
        lines={[
          issuer,
          joinParts(
            [
              issuedDate && `Issued ${formatMonth(issuedDate)}`,
              expiryDate && `Expires ${formatMonth(expiryDate)}`,
              credentialId && `ID ${credentialId}`,
            ],
            '. ',
          ),
        ]}
      />
    ),
  },

  achievements: {
    title: 'Your achievements',
    addLabel: 'Add achievement',
    empty: {
      title: 'Nothing here yet',
      description: 'A talk, a prize or a merged pull request all count.',
    },
    deleteNote: 'Its link and description go with it.',
    fields: [
      {
        name: 'type',
        label: 'Type',
        kind: 'select',
        options: ACHIEVEMENT_TYPE_LABELS,
        required: true,
      },
      { name: 'title', label: 'Title', required: true },
      { name: 'organization', label: 'Given or hosted by' },
      { name: 'date', label: 'Date', kind: 'date' },
      url('url', true),
      {
        name: 'description',
        label: 'Description',
        kind: 'textarea',
        isWide: true,
      },
    ],
    nameOf: ({ title }) => title,
    renderEntry: ({ type, title, organization, date, description }) => (
      <EntryText
        title={title}
        badges={
          <Badge variant="secondary">{ACHIEVEMENT_TYPE_LABELS[type]}</Badge>
        }
        lines={[joinParts([organization, date && formatMonth(date)])]}
      >
        {description && <p className="whitespace-pre-line">{description}</p>}
      </EntryText>
    ),
  },

  languages: {
    title: 'Your languages',
    addLabel: 'Add language',
    empty: {
      title: 'No languages yet',
      description: 'Some forms ask which ones you speak, and how well.',
    },
    deleteNote: 'Its level goes with it.',
    fields: [
      { name: 'name', label: 'Language', required: true },
      {
        name: 'level',
        label: 'Level',
        kind: 'select',
        options: LANGUAGE_LEVEL_LABELS,
      },
    ],
    nameOf: ({ name }) => name,
    renderEntry: ({ name, level }) => (
      <EntryText
        title={name}
        lines={[level ? LANGUAGE_LEVEL_LABELS[level] : 'Level not set']}
      />
    ),
  },
};

const describeGrade = (grade: string, scale: string | null) => {
  if (!scale) return grade;
  return /^\d/.test(scale) ? `${grade} out of ${scale}` : `${grade} ${scale}`;
};

const WARN_DAYS = 60;

function ExpiryBadge({ day }: { day: string | null }) {
  if (!day) return null;
  const daysLeft = Math.round(
    (Date.parse(day) - Date.parse(getToday())) / DAY_MS,
  );
  if (daysLeft < 0) return <Badge variant="secondary">Expired</Badge>;
  if (daysLeft > WARN_DAYS) return null;
  return (
    <Badge variant="warning">
      {daysLeft ? `Expires in ${countOf(daysLeft, 'day')}` : 'Expires today'}
    </Badge>
  );
}

/** A section whose entries are only fields, so they all work the same way. */
export function SimpleListPanel<S extends SimpleSection>({
  section,
}: {
  section: S;
}) {
  const { data, error, reload, refresh } = useSections<SimpleSection>(section);
  if (!data) return <LoadState error={error} onRetry={reload} />;

  const { fields, ...list } = LISTS[section];
  return (
    <EntryList<ProfileEntry[S]>
      {...list}
      section={section}
      entries={data[section] as ProfileEntry[S][]}
      error={error}
      refresh={refresh}
      renderForm={(props) => (
        <SimpleEntryForm
          section={section}
          fields={fields}
          addLabel={list.addLabel}
          {...props}
        />
      )}
    />
  );
}
