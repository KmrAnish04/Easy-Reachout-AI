import { ExperienceYears, JobType } from '@easy-reachout-ai/shared';
import { toDate } from '../jobs/job-dates';

/** When a job or project was. Days are YYYY-MM-DD, so they compare as text. */
export interface Period {
  startDate: string | null;
  endDate: string | null;
  isCurrent: boolean;
}

export interface JobPeriod extends Period {
  id: string;
  jobType: JobType | null;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const DAYS_PER_YEAR = 365.25;

/** The years up to today. Internships are counted on their own. */
export function calculateYears(
  jobs: JobPeriod[],
  today: string,
): ExperienceYears {
  const internships = jobs.filter((job) => job.jobType === 'INTERNSHIP');
  const others = jobs.filter((job) => job.jobType !== 'INTERNSHIP');
  return {
    years: jobs.length ? yearsIn(others, today) : null,
    internshipYears: jobs.length ? yearsIn(internships, today) : null,
    jobsMissingDates: jobs.filter((job) => !hasDates(job)).map((job) => job.id),
  };
}

/** Whether it's going on today. A last day that is known can be in the future. */
export function isOngoing(
  { startDate, endDate, isCurrent }: Period,
  today: string,
): boolean {
  if (startDate && startDate > today) return false;
  return isCurrent || (endDate !== null && endDate >= today);
}

/** The latest day in any of these, or null if no end is known. */
export function findLastUsed(periods: Period[], today: string): string | null {
  const days = periods.flatMap((period) => {
    if (isOngoing(period, today)) return [today];
    return period.endDate && period.endDate < today ? [period.endDate] : [];
  });
  return days.sort().at(-1) ?? null;
}

type Dated<P extends Period> = P & { startDate: string };

function hasDates<P extends Period>(period: P): period is Dated<P> {
  const { startDate, endDate, isCurrent } = period;
  return startDate !== null && (isCurrent || endDate !== null);
}

/** 0 if there are no jobs of this kind, null if none of them has dates. */
function yearsIn(jobs: Period[], today: string): number | null {
  const dated = jobs.filter(hasDates);
  if (jobs.length && !dated.length) return null;
  return Math.round((countDays(dated, today) / DAYS_PER_YEAR) * 10) / 10;
}

/** Days with at least one job, including the first and last day of each. */
function countDays(jobs: Dated<Period>[], today: string): number {
  const periods = jobs
    .map(({ startDate, endDate }) => ({
      start: toDayNumber(startDate),
      end: toDayNumber(endDate && endDate < today ? endDate : today),
    }))
    .sort((a, b) => a.start - b.start);

  let days = 0;
  let countedUntil = -Infinity;
  for (const { start, end } of periods) {
    const from = Math.max(start, countedUntil + 1);
    // False for a job inside an earlier one, or one that hasn't started.
    if (end < from) continue;
    days += end - from + 1;
    countedUntil = end;
  }
  return days;
}

function toDayNumber(day: string): number {
  return toDate(day).getTime() / DAY_MS;
}
