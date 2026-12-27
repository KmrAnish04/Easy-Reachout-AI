import Link from 'next/link';
import type { JobListItem } from '@easy-reachout-ai/shared';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { formatDay, formatTime } from '@/lib/format-date';
import { WORK_MODE_LABELS } from '@/lib/job-display';
import { isFollowUpDue } from '@/lib/job-filters';
import { cn } from '@/lib/utils';
import { AgentBadge, ApplyMethodIcon, JobSourceBadge } from './job-badges';
import { JobStatusMenu, type ChangeStatus } from './job-status-menu';

export const jobHref = ({ id }: Pick<JobListItem, 'id'>) => `/jobs/${id}`;

interface JobsProps {
  jobs: JobListItem[];
  today: string;
  onStatusChange: ChangeStatus;
}

/**
 * A table, or cards when there's no room for one. It goes by the space next to
 * the sidebar, not the screen, so the parent must be a `@container`.
 */
export function JobsTable(props: JobsProps) {
  return (
    <>
      <div className="hidden @3xl:block">
        <WideJobs {...props} />
      </div>
      <div className="@3xl:hidden">
        <NarrowJobs {...props} />
      </div>
    </>
  );
}

function WideJobs({ jobs, today, onStatusChange }: JobsProps) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Job</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Location</TableHead>
          <TableHead>Source</TableHead>
          <TableHead>Apply via</TableHead>
          <TableHead>Next step</TableHead>
          <TableHead>Added</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {jobs.map((job) => (
          <TableRow key={job.id}>
            <TableCell className="min-w-40 whitespace-normal wrap-anywhere">
              <JobTitle job={job} />
              <p className="text-muted-foreground">{job.company}</p>
            </TableCell>
            <TableCell>
              <JobStatusMenu job={job} onChange={onStatusChange} />
            </TableCell>
            <TableCell className="min-w-28 whitespace-normal wrap-anywhere">
              {job.location}
              <p className="text-muted-foreground">
                {job.workMode && WORK_MODE_LABELS[job.workMode]}
              </p>
            </TableCell>
            <TableCell>
              {job.source && <JobSourceBadge source={job.source} />}
            </TableCell>
            <TableCell>
              <ApplyMethods job={job} />
            </TableCell>
            <TableCell className="min-w-32 whitespace-normal wrap-anywhere">
              <NextStep job={job} today={today} />
            </TableCell>
            <TableCell>
              <div className="flex flex-col items-start gap-1">
                {formatTime(job.createdAt)}
                {job.addedBy === 'AGENT' && <AgentBadge />}
              </div>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

function NarrowJobs({ jobs, today, onStatusChange }: JobsProps) {
  return (
    <ul aria-label="Jobs" className="flex flex-col gap-3">
      {jobs.map((job) => {
        const place = [
          job.location,
          job.workMode && WORK_MODE_LABELS[job.workMode],
        ].filter(Boolean);
        return (
          <li key={job.id}>
            <Card size="sm">
              <CardHeader>
                <CardTitle className="wrap-anywhere">
                  <JobTitle job={job} />
                </CardTitle>
                {job.company && (
                  <p className="wrap-anywhere text-muted-foreground">
                    {job.company}
                  </p>
                )}
              </CardHeader>
              <CardContent className="flex flex-col gap-2 wrap-anywhere">
                <JobStatusMenu job={job} onChange={onStatusChange} />
                {place.length > 0 && <p>{place.join(' · ')}</p>}
                {job.nextStep && <NextStep job={job} today={today} />}
                <div className="flex flex-wrap items-center gap-3">
                  {job.source && <JobSourceBadge source={job.source} />}
                  <ApplyMethods job={job} />
                  <span className="text-muted-foreground">
                    Added {formatTime(job.createdAt)}
                  </span>
                  {job.addedBy === 'AGENT' && <AgentBadge />}
                </div>
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}

function JobTitle({ job }: { job: JobListItem }) {
  return (
    <Link
      href={jobHref(job)}
      className="font-medium underline-offset-4 hover:underline"
    >
      {job.title}
    </Link>
  );
}

/** One icon for each kind, even if a job has two links. */
function ApplyMethods({ job }: { job: JobListItem }) {
  const types = [...new Set(job.applyMethods.map(({ type }) => type))];
  if (!types.length) return null;
  return (
    <div className="flex gap-2">
      {types.map((type) => (
        <ApplyMethodIcon key={type} type={type} />
      ))}
    </div>
  );
}

export function NextStep({ job, today }: { job: JobListItem; today: string }) {
  if (!job.nextStep) return null;
  return (
    <div>
      <p>{job.nextStep}</p>
      {job.nextStepDate && (
        <p
          className={cn(
            isFollowUpDue(job, today)
              ? 'text-destructive'
              : 'text-muted-foreground',
          )}
        >
          {isFollowUpDue(job, today) && 'Due '}
          {formatDay(job.nextStepDate)}
        </p>
      )}
    </div>
  );
}
