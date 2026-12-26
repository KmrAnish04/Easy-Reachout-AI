import { JobStatus } from '@easy-reachout-ai/shared';
import { addDays } from './job-dates';

const FOLLOW_UP = 'Follow up';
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
 *
 * Going back to saved on the same day undoes this, so a wrong click doesn't
 * leave a follow-up for a job the user never applied to.
 */
export function withAppliedDefaults<T extends JobTracking>(
  job: T,
  previousStatus: JobStatus | null,
  today: string,
): T {
  if (job.status === 'SAVED' && previousStatus === 'APPLIED') {
    return withoutAppliedDefaults(job, today);
  }
  if (job.status !== 'APPLIED' || previousStatus === 'APPLIED') return job;

  return {
    ...job,
    appliedDate: job.appliedDate ?? today,
    ...(job.nextStep === null && {
      nextStep: FOLLOW_UP,
      nextStepDate: addDays(today, FOLLOW_UP_DAYS),
    }),
  };
}

/** Clears only what still looks exactly as it was filled in today. */
function withoutAppliedDefaults<T extends JobTracking>(
  job: T,
  today: string,
): T {
  const isOurFollowUp =
    job.nextStep === FOLLOW_UP &&
    job.nextStepDate === addDays(today, FOLLOW_UP_DAYS);
  return {
    ...job,
    ...(job.appliedDate === today && { appliedDate: null }),
    ...(isOurFollowUp && { nextStep: null, nextStepDate: null }),
  };
}
