import type {
  AchievementType,
  EducationLevel,
  LanguageLevel,
  LinkType,
  PayPeriod,
  SkillCategory,
  SkillLevel,
  WorkAuthorizationStatus,
} from '@easy-reachout-ai/shared';
import { getToday } from './today';

export const SKILL_CATEGORY_LABELS: Record<SkillCategory, string> = {
  LANGUAGE: 'Language',
  FRAMEWORK: 'Framework',
  DATABASE: 'Database',
  CLOUD: 'Cloud',
  TOOL: 'Tool',
  CONCEPT: 'Concept',
  SOFT_SKILL: 'Soft skill',
  OTHER: 'Other',
};

export const SKILL_LEVEL_LABELS: Record<SkillLevel, string> = {
  BEGINNER: 'Beginner',
  INTERMEDIATE: 'Intermediate',
  ADVANCED: 'Advanced',
  EXPERT: 'Expert',
};

export const EDUCATION_LEVEL_LABELS: Record<EducationLevel, string> = {
  CLASS_10: '10th',
  CLASS_12: '12th',
  DIPLOMA: 'Diploma',
  BACHELORS: "Bachelor's",
  MASTERS: "Master's",
  DOCTORATE: 'Doctorate',
  OTHER: 'Other',
};

export const ACHIEVEMENT_TYPE_LABELS: Record<AchievementType, string> = {
  AWARD: 'Award',
  PUBLICATION: 'Publication',
  PATENT: 'Patent',
  TALK: 'Talk',
  OPEN_SOURCE: 'Open source',
  VOLUNTEERING: 'Volunteering',
  OTHER: 'Other',
};

export const LANGUAGE_LEVEL_LABELS: Record<LanguageLevel, string> = {
  BASIC: 'Basic',
  CONVERSATIONAL: 'Conversational',
  PROFESSIONAL: 'Professional',
  FLUENT: 'Fluent',
  NATIVE: 'Native',
};

export const LINK_TYPE_LABELS: Record<LinkType, string> = {
  LINKEDIN: 'LinkedIn',
  GITHUB: 'GitHub',
  PORTFOLIO: 'Portfolio',
  LEETCODE: 'LeetCode',
  OTHER: 'Other',
};

export const WORK_AUTHORIZATION_LABELS: Record<
  WorkAuthorizationStatus,
  string
> = {
  CITIZEN: 'Citizen',
  PERMANENT_RESIDENT: 'Permanent resident',
  VISA: 'Visa',
  NOT_AUTHORIZED: 'Not authorized',
};

export const PAY_PERIOD_LABELS: Record<PayPeriod, string> = {
  YEAR: 'A year',
  MONTH: 'A month',
  DAY: 'A day',
  HOUR: 'An hour',
};

const currencyNames = new Intl.DisplayNames('en', { type: 'currency' });

/** The code comes first, so typing "INR" in a select finds it. */
export const CURRENCY_LABELS: Record<string, string> = Object.fromEntries(
  Intl.supportedValuesOf('currency').map((code) => [
    code,
    `${code}, ${currencyNames.of(code)}`,
  ]),
);

/** Null is "not answered", so it's never shown as a no. */
export function describeSponsorship({
  needsSponsorshipNow: now,
  needsSponsorshipLater: later,
}: {
  needsSponsorshipNow: boolean | null;
  needsSponsorshipLater: boolean | null;
}): string {
  if (now === null && later === null) return 'Sponsorship not answered';
  const need = (isNeeded: boolean) =>
    isNeeded ? 'Needs sponsorship' : 'No sponsorship needed';
  if (now === null) return `${need(later === true)} later`;
  if (later === null) return `${need(now)} now`;
  if (now === later) return `${need(now)}, now ${now ? 'and' : 'or'} later`;
  return `${need(now)} now, but ${later ? 'needed' : 'not'} later`;
}

const monthFormat = new Intl.DateTimeFormat('en-GB', {
  month: 'short',
  year: 'numeric',
});

/** A calendar day (YYYY-MM-DD) as "Jul 2024". */
export const formatMonth = (day: string) =>
  monthFormat.format(new Date(`${day}T00:00:00`));

interface Period {
  startDate: string | null;
  endDate: string | null;
  isCurrent?: boolean;
}

/** "Jul 2024 to now", or '' if no date is known. */
export function describePeriod({ startDate, endDate, isCurrent }: Period) {
  const end = isCurrent ? 'now' : endDate && formatMonth(endDate);
  if (startDate) return `${formatMonth(startDate)} to ${end || 'unknown'}`;
  if (isCurrent) return 'Current';
  return end ? `Until ${end}` : '';
}

export const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_PER_YEAR = 365.25;

/** How long one job was, to one decimal, or null if a date is missing. */
export function yearsOf(
  { startDate, endDate, isCurrent }: Period,
  today = getToday(),
): number | null {
  const end = isCurrent || (endDate && endDate > today) ? today : endDate;
  if (!startDate || !end || startDate > end) return null;
  // The last day counts too.
  const days = (Date.parse(end) - Date.parse(startDate)) / DAY_MS + 1;
  return Math.round((days / DAYS_PER_YEAR) * 10) / 10;
}

export const describeYears = (years: number) =>
  `${years} ${years === 1 ? 'year' : 'years'}`;

export const countOf = (count: number, one: string, many = `${one}s`) =>
  `${count} ${count === 1 ? one : many}`;

/** Joins the parts that have something in them. */
export const joinParts = (
  parts: (string | null | undefined | false)[],
  separator = ', ',
) => parts.filter(Boolean).join(separator);
