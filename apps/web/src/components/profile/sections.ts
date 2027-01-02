import type { ProfileSection } from '@easy-reachout-ai/shared';

export type SectionGroup = 'career' | 'applications' | 'private';

interface SectionInfo {
  section: ProfileSection;
  label: string;
  group: SectionGroup;
  /** Under the name in the overview. Sections with single facts say what's missing. */
  hint?: string;
  /** The last part of its address. */
  slug: string;
  /** Under the title of its page. */
  intro: string;
}

export const SECTION_GROUPS: Record<
  SectionGroup,
  { label: string; description: string }
> = {
  career: {
    label: 'Career',
    description: 'What you have done. Used for job scores and resumes.',
  },
  applications: {
    label: 'Applications',
    description: 'What application forms ask for.',
  },
  private: {
    label: 'Private',
    description: 'Needs its own permission before any agent can read it.',
  },
};

/** Every section, in the order it's shown. */
export const SECTIONS: readonly SectionInfo[] = [
  {
    section: 'summary',
    label: 'Summary',
    group: 'career',
    slug: 'summary',
    intro: 'The general version. A target role can have its own.',
  },
  {
    section: 'target_roles',
    label: 'Target roles',
    group: 'career',
    hint: 'The jobs you want, most wanted first',
    slug: 'target-roles',
    intro:
      'Each one can have its own headline and summary. Your experience stays the same.',
  },
  {
    section: 'skills',
    label: 'Skills',
    group: 'career',
    hint: 'With years worked out from your jobs',
    slug: 'skills',
    intro:
      'Link each skill to where you used it, and the years work themselves out.',
  },
  {
    section: 'experience',
    label: 'Experience',
    group: 'career',
    hint: 'Jobs and internships',
    slug: 'experience',
    intro:
      'Jobs and internships. Your years of experience come from these dates.',
  },
  {
    section: 'projects',
    label: 'Projects',
    group: 'career',
    hint: 'Work outside a job, or worth its own entry',
    slug: 'projects',
    intro: 'Side projects, open source, or work that deserves its own entry.',
  },
  {
    section: 'education',
    label: 'Education',
    group: 'career',
    hint: 'From 10th to your latest degree',
    slug: 'education',
    intro: 'Many forms in India also ask for your 10th and 12th marks.',
  },
  {
    section: 'certifications',
    label: 'Certifications',
    group: 'career',
    hint: 'With issue and expiry dates',
    slug: 'certifications',
    intro: 'Include the ID or link, so a recruiter can check it.',
  },
  {
    section: 'achievements',
    label: 'Achievements',
    group: 'career',
    hint: 'Awards, talks, patents, open source',
    slug: 'achievements',
    intro:
      'Awards, publications, patents, talks, open source and volunteering.',
  },
  {
    section: 'languages',
    label: 'Languages',
    group: 'career',
    hint: 'The ones you speak',
    slug: 'languages',
    intro: 'The ones you speak. Programming languages go in Skills.',
  },
  {
    section: 'contact',
    label: 'Contact',
    group: 'applications',
    slug: 'contact',
    intro: 'As it should appear on applications.',
  },
  {
    section: 'links',
    label: 'Links',
    group: 'applications',
    hint: 'LinkedIn, GitHub, portfolio',
    slug: 'links',
    intro: 'Almost every form asks for LinkedIn.',
  },
  {
    section: 'preferences',
    label: 'Preferences',
    group: 'applications',
    slug: 'preferences',
    intro: 'Used to score jobs, and to answer forms.',
  },
  {
    section: 'work_authorization',
    label: 'Work authorization',
    group: 'applications',
    hint: 'Where you can work, and sponsorship',
    slug: 'work-authorization',
    intro:
      "Most forms ask if you can work in the job's country. Add one entry for each.",
  },
  {
    section: 'screening',
    label: 'Screening questions',
    group: 'applications',
    slug: 'screening',
    intro:
      '"Not answered" is not the same as "No". Agents ask you instead of guessing.',
  },
  {
    section: 'saved_answers',
    label: 'Saved answers',
    group: 'applications',
    hint: 'For questions you get again and again',
    slug: 'saved-answers',
    intro:
      'Write it once. Applications reuse it when a form asks something similar.',
  },
  {
    section: 'pay',
    label: 'Pay',
    group: 'private',
    slug: 'pay',
    intro: 'All amounts use the same currency and period.',
  },
  {
    section: 'demographics',
    label: 'Demographics',
    group: 'private',
    hint: 'Never required',
    slug: 'demographics',
    intro: 'Never required. Companies ask for this to report on diversity.',
  },
  {
    section: 'references',
    label: 'References',
    group: 'private',
    hint: 'People who can vouch for you',
    slug: 'references',
    intro: "Ask them first. These are other people's details.",
  },
];

export const findSectionBySlug = (slug: string) =>
  SECTIONS.find((info) => info.slug === slug);

/** Names for the fields that the overview can report as missing. */
export const FIELD_LABELS: Record<string, string> = {
  headline: 'headline',
  summary: 'summary',
  legalFirstName: 'first name',
  legalLastName: 'last name',
  preferredName: 'preferred name',
  applicationEmail: 'email',
  phone: 'phone',
  street: 'street',
  city: 'city',
  state: 'state',
  postalCode: 'postal code',
  country: 'country',
  jobTypes: 'job types',
  workModes: 'work modes',
  cities: 'cities',
  willingToRelocate: 'relocation',
  maxOfficeDays: 'office days',
  maxTravelPercent: 'travel',
  willingToDoShifts: 'shifts',
  willingToBeOnCall: 'on-call',
  noticePeriodDays: 'notice period',
  lastWorkingDay: 'last working day',
  earliestStart: 'earliest start',
  companiesToAvoid: 'companies to avoid',
  isOver18: 'over 18',
  hasNonCompete: 'non-compete',
  isGovernmentOfficial: 'government official',
  acceptsBackgroundCheck: 'background check',
  hasDrivingLicence: 'driving licence',
  hasSecurityClearance: 'security clearance',
  currentFixedPay: 'fixed pay',
  currentVariablePay: 'variable pay',
  expectedPay: 'expected pay',
  minimumPay: 'minimum pay',
  payCurrency: 'currency',
  payPeriod: 'period',
};
