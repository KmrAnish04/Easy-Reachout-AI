import { z } from 'zod';
import {
  anyOf,
  requiredText,
  withoutExactRepeats,
  withoutRepeats,
} from './fields';
import { ProfileFacts, ProfileSection, profileSectionSchema } from './profile';
import type { ProfileEntry, ProfileListSection } from './profile-lists';

/**
 * Need a permission of their own. Agents that score jobs or write resumes never
 * get them.
 */
export const privateProfileSections: readonly ProfileSection[] = [
  'pay',
  'demographics',
  'references',
];

/** Query of GET /profile/sections. */
export const readProfileSectionsSchema = z
  .object({
    sections: anyOf(profileSectionSchema)
      .refine((sections) => sections.length > 0, 'Name at least one section')
      .transform(withoutExactRepeats),
    /**
     * Limits `experience` and `projects` to where at least one of these skills
     * was used: `?skills=Docker&skills=Go`. Not split at commas, which a name
     * can have.
     */
    skills: z.preprocess(
      (value) => (typeof value === 'string' ? [value] : value),
      z
        .array(requiredText(100, 'Enter a skill'))
        .max(50)
        .transform(withoutRepeats)
        .optional(),
    ),
  })
  .strict();
export type ReadProfileSectionsInput = z.output<
  typeof readProfileSectionsSchema
>;

/**
 * Calculated from the dates of jobs, to one decimal. Jobs at the same time count
 * once. Null means unknown: there are no jobs, or none with dates.
 */
export interface ExperienceYears {
  /** Without internships. */
  years: number | null;
  internshipYears: number | null;
  /** Ids of jobs that can't be counted, so the calculated years are too low. */
  jobsMissingDates: string[];
}

export interface ProfileSummary extends ExperienceYears {
  headline: string | null;
  summary: string | null;
  /** More than one if the user has two jobs at once. */
  currentJobs: { id: string; company: string; title: string }[];
}

/** `years` is the user's own number if there is one. */
export type ProfileSkill = ProfileEntry['skills'] &
  ExperienceYears & {
    /** In a job or a project. Today if it's still in use. */
    lastUsed: string | null;
  };

type ProfileLists = { [S in ProfileListSection]: ProfileEntry[S][] };

/** Every section as agents and the web app read it. */
export interface ProfileContent
  extends Omit<ProfileFacts, 'summary'>, Omit<ProfileLists, 'skills'> {
  summary: ProfileSummary;
  skills: ProfileSkill[];
}

/** What GET /profile/sections returns. */
export interface ProfileSectionsResponse {
  sections: Partial<ProfileContent>;
  /** Asked for, but private and not for this caller. They may have content. */
  notAllowed: ProfileSection[];
  /** Skills from the filter that aren't in the profile. */
  unknownSkills: string[];
}

/** Names of fields and numbers only, never an answer. */
export type ProfileSectionOverview =
  | {
      section: keyof ProfileFacts;
      /** How many fields are answered. "Prefer not to say" is an answer. */
      answered: number;
      /** The fields that aren't. */
      missing: string[];
    }
  | { section: ProfileListSection; entries: number };

/** What GET /profile returns. */
export interface ProfileOverview {
  sections: ProfileSectionOverview[];
  /** Private and not for this caller. They may have content. */
  notAllowed: ProfileSection[];
}
