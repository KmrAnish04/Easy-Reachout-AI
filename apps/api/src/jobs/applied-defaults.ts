import { JobStatus } from '@easy-reachout-ai/shared';
import { addDays } from './job-dates';

const FOLLOW_UP_DAYS = 5;

export interface JobTracking {
  status: JobStatus;
  appliedDate: string | null;
  nextStep: string | null;
  nextStepDate: string | null;
}

/**
 * A job that has just been marked as applied gets today as its applied date
 * and a follow-up, unless it already has them. Later edits are left alone, so
 * a date or next step the user clears stays cleared.
 */
export function withAppliedDefaults<T extends JobTracking>(
  job: T,
  previousStatus: JobStatus | null,
  today: string,
): T {
  if (job.status !== 'APPLIED' || previousStatus === 'APPLIED') return job;

  return {
    ...job,
    appliedDate: job.appliedDate ?? today,
    ...(job.nextStep === null && {
      nextStep: 'Follow up',
      nextStepDate: addDays(today, FOLLOW_UP_DAYS),
    }),
  };
}
