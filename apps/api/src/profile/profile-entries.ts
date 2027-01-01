import {
  ProfileEntry,
  ProfileEntryChanges,
  ProfileListSection,
} from '@easy-reachout-ai/shared';
import { toDate, toDay } from '../jobs/job-dates';
import { EntryColumns, EntryLinks, EntryRow } from './profile-lists.repository';

/** From a row in the database to what the API returns. */
export const toEntry: {
  [S in ProfileListSection]: (row: EntryRow<S>) => ProfileEntry[S];
} = {
  links: (row) => row,
  target_roles: (row) => row,
  skills: ({ experiences, projects, ...row }) => ({
    ...row,
    yearsOverride: row.yearsOverride?.toNumber() ?? null,
    experienceIds: experiences.map(({ experienceId }) => experienceId),
    projectIds: projects.map(({ projectId }) => projectId),
  }),
  experience: ({ skills, ...row }) => ({
    ...row,
    startDate: row.startDate && toDay(row.startDate),
    endDate: row.endDate && toDay(row.endDate),
    skillIds: skills.map(({ skillId }) => skillId),
  }),
  projects: ({ skills, ...row }) => ({
    ...row,
    startDate: row.startDate && toDay(row.startDate),
    endDate: row.endDate && toDay(row.endDate),
    skillIds: skills.map(({ skillId }) => skillId),
  }),
  education: (row) => ({
    ...row,
    startDate: row.startDate && toDay(row.startDate),
    endDate: row.endDate && toDay(row.endDate),
  }),
  certifications: (row) => ({
    ...row,
    issuedDate: row.issuedDate && toDay(row.issuedDate),
    expiryDate: row.expiryDate && toDay(row.expiryDate),
  }),
  achievements: (row) => ({ ...row, date: row.date && toDay(row.date) }),
  languages: (row) => row,
  work_authorization: (row) => ({
    ...row,
    expiryDate: row.expiryDate && toDay(row.expiryDate),
  }),
  saved_answers: (row) => row,
  references: (row) => row,
};

/** From what was sent to the entry's own columns. */
export const toColumns: {
  [S in ProfileListSection]: (
    changes: ProfileEntryChanges[S],
  ) => EntryColumns<S>;
} = {
  links: (changes) => changes,
  target_roles: (changes) => changes,
  skills: ({ experienceIds, projectIds, ...changes }) => changes,
  experience: ({ skillIds, ...changes }) => ({
    ...changes,
    startDate: changes.startDate && toDate(changes.startDate),
    endDate: changes.endDate && toDate(changes.endDate),
  }),
  projects: ({ skillIds, ...changes }) => ({
    ...changes,
    startDate: changes.startDate && toDate(changes.startDate),
    endDate: changes.endDate && toDate(changes.endDate),
  }),
  education: (changes) => ({
    ...changes,
    startDate: changes.startDate && toDate(changes.startDate),
    endDate: changes.endDate && toDate(changes.endDate),
  }),
  certifications: (changes) => ({
    ...changes,
    issuedDate: changes.issuedDate && toDate(changes.issuedDate),
    expiryDate: changes.expiryDate && toDate(changes.expiryDate),
  }),
  achievements: (changes) => ({
    ...changes,
    date: changes.date && toDate(changes.date),
  }),
  languages: (changes) => changes,
  work_authorization: (changes) => ({
    ...changes,
    expiryDate: changes.expiryDate && toDate(changes.expiryDate),
  }),
  saved_answers: (changes) => changes,
  references: (changes) => changes,
};

/** The fields that hold ids of entries in other lists, if there are any. */
export interface LinkedIds {
  skillIds?: string[];
  experienceIds?: string[];
  projectIds?: string[];
  [otherField: string]: unknown;
}

export function toLinks(changes: LinkedIds): EntryLinks {
  const { skillIds, experienceIds, projectIds } = changes;
  return {
    ...(skillIds && { skills: skillIds.map((skillId) => ({ skillId })) }),
    ...(experienceIds && {
      experiences: experienceIds.map((experienceId) => ({ experienceId })),
    }),
    ...(projectIds && {
      projects: projectIds.map((projectId) => ({ projectId })),
    }),
  };
}
