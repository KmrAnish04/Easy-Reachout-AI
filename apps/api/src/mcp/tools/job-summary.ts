import { JobListItem } from '@easy-reachout-ai/shared';
import { todayIn } from '../../jobs/job-dates';

/** A job in a few lines, without the ways to apply. */
export function toJobSummary(job: JobListItem, timeZone: string | null) {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    workMode: job.workMode,
    jobType: job.jobType,
    source: job.source,
    status: job.status,
    deadline: job.deadline,
    appliedDate: job.appliedDate,
    nextStep: job.nextStep,
    nextStepDate: job.nextStepDate,
    addedOn: todayIn(timeZone, new Date(job.createdAt)),
  };
}
