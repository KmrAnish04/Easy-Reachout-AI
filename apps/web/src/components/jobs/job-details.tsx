'use client';

import { useCallback, useEffect, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CircleCheckIcon, ExternalLinkIcon, PencilIcon } from 'lucide-react';
import type { JobResponse } from '@easy-reachout-ai/shared';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { useRequest } from '@/hooks/use-request';
import { getContactLink } from '@/lib/contact-link';
import { formatDateTime, formatDay, formatTime } from '@/lib/format-date';
import {
  APPLY_METHOD_DISPLAY,
  JOB_TYPE_LABELS,
  PERSON_ROLE_LABELS,
  WORK_MODE_LABELS,
} from '@/lib/job-display';
import { changeJobStatus, getJob } from '@/lib/jobs-api';
import { getToday } from '@/lib/today';
import { DeleteJobButton } from './delete-job-button';
import { ApplyMethodIcon, JobSourceBadge, JobStatusBadge } from './job-badges';
import { JobStatusMenu } from './job-status-menu';
import { NextStep } from './jobs-table';

interface JobDetailsProps {
  id: string;
  /** Shown at the top, such as "Job added". */
  notice?: string;
}

export function JobDetails({ id, notice }: JobDetailsProps) {
  const router = useRouter();
  const { data, error, reload, setData } = useRequest(
    useCallback(() => getJob(id), [id]),
  );

  // Takes the notice out of the address, so a reload or Back won't repeat it.
  useEffect(() => {
    if (notice) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [notice]);

  if (error) {
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <div className="flex gap-2">
          <Button variant="outline" onClick={reload}>
            Try again
          </Button>
          <Link href="/jobs" className={buttonVariants({ variant: 'outline' })}>
            Back to jobs
          </Link>
        </div>
      </div>
    );
  }
  if (!data) return <Spinner className="mx-auto my-8" />;

  return (
    <>
      {notice && (
        <Alert role="status">
          <CircleCheckIcon />
          <AlertDescription>{notice}</AlertDescription>
        </Alert>
      )}
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
          <h1 className="text-3xl font-bold">{data.title}</h1>
          {data.company && (
            <p className="text-muted-foreground">{data.company}</p>
          )}
          <JobStatusMenu
            job={data}
            onChange={async (_, status) => {
              const updated = await changeJobStatus(id, {
                status,
                today: getToday(),
              });
              setData(() => updated);
            }}
          />
        </div>
        <div className="flex gap-2">
          <Link
            href={`/jobs/${id}/edit`}
            // Saving comes back here, so Back then leads to the list.
            replace
            className={buttonVariants({ variant: 'outline' })}
          >
            <PencilIcon data-icon="inline-start" />
            Edit
          </Link>
          <DeleteJobButton
            id={id}
            title={data.title}
            onDeleted={() => router.replace('/jobs')}
          />
        </div>
      </header>

      <ApplyMethods job={data} />
      <Tracking job={data} />
      <Details job={data} />
      {data.description && (
        <Section title="Description">
          <LongText>{data.description}</LongText>
        </Section>
      )}
      <People job={data} />
      <StatusHistory job={data} />
    </>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="wrap-anywhere">{children}</CardContent>
    </Card>
  );
}

/** Keeps the line breaks the user typed or pasted. */
const LongText = ({ children }: { children: string }) => (
  <p className="whitespace-pre-wrap">{children}</p>
);

/** A link to another website. */
function WebLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="underline underline-offset-4"
    >
      {children}
    </a>
  );
}

function ApplyMethods({ job }: { job: JobResponse }) {
  if (!job.applyMethods.length) return null;
  return (
    <Section title="Ways to apply">
      <ul aria-label="Ways to apply" className="flex flex-col gap-4">
        {job.applyMethods.map(({ type, value, note }, index) => {
          const link = getContactLink(type, value);
          return (
            <li
              key={index}
              className="flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex min-w-0 flex-1 basis-60 items-start gap-3">
                <span className="mt-0.5 shrink-0">
                  <ApplyMethodIcon type={type} />
                </span>
                <div className="min-w-0">
                  <p>{value}</p>
                  {note && <p className="text-muted-foreground">{note}</p>}
                </div>
              </div>
              {link && (
                <a
                  href={link.href}
                  {...(link.isWebsite && {
                    target: '_blank',
                    rel: 'noopener noreferrer',
                  })}
                  aria-label={`${link.label}: ${value}`}
                  className={buttonVariants({ variant: 'outline', size: 'sm' })}
                >
                  {link.label}
                  {link.isWebsite && (
                    <ExternalLinkIcon data-icon="inline-end" />
                  )}
                </a>
              )}
              {!link && (
                <Badge variant="outline">
                  {APPLY_METHOD_DISPLAY[type].label}
                </Badge>
              )}
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

function Tracking({ job }: { job: JobResponse }) {
  return (
    <FactsSection
      title="Tracking"
      facts={[
        [
          'Next step',
          job.nextStep && <NextStep job={job} today={getToday()} />,
        ],
        ['Applied', job.appliedDate && formatDay(job.appliedDate)],
        ['Added', formatTime(job.createdAt)],
        ['Notes', job.notes && <LongText>{job.notes}</LongText>],
      ]}
    />
  );
}

function Details({ job }: { job: JobResponse }) {
  return (
    <FactsSection
      title="Details"
      facts={[
        ['Location', job.location],
        ['Work mode', job.workMode && WORK_MODE_LABELS[job.workMode]],
        ['Job type', job.jobType && JOB_TYPE_LABELS[job.jobType]],
        ['Experience', formatExperience(job)],
        ['Salary', job.salary],
        ['Deadline', job.deadline && formatDay(job.deadline)],
        ['Source', job.source && <JobSourceBadge source={job.source} />],
        [
          'Link to the post',
          job.postUrl && <WebLink href={job.postUrl}>{job.postUrl}</WebLink>,
        ],
        [
          'Skills',
          job.skills.length > 0 && (
            <span className="flex flex-wrap gap-1">
              {job.skills.map((skill) => (
                <Badge key={skill} variant="secondary">
                  {skill}
                </Badge>
              ))}
            </span>
          ),
        ],
      ]}
    />
  );
}

/** A list of names and values, without the ones that aren't set. */
function FactsSection({
  title,
  facts,
}: {
  title: string;
  facts: [name: string, value: ReactNode][];
}) {
  const known = facts.filter(([, value]) => value);
  if (!known.length) return null;
  return (
    <Section title={title}>
      <dl className="grid gap-4 sm:grid-cols-2">
        {known.map(([name, value]) => (
          <div key={name} className="flex min-w-0 flex-col gap-1">
            <dt className="text-muted-foreground">{name}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </Section>
  );
}

function formatExperience({
  experienceMin: min,
  experienceMax: max,
}: JobResponse) {
  const years = (count: number) => (count === 1 ? 'year' : 'years');
  if (min !== null && max !== null) {
    return min === max
      ? `${min} ${years(min)}`
      : `${min} to ${max} ${years(max)}`;
  }
  if (min !== null) return `${min} ${years(min)} or more`;
  if (max !== null) return `Up to ${max} ${years(max)}`;
  return null;
}

function People({ job }: { job: JobResponse }) {
  if (!job.people.length) return null;
  return (
    <Section title="People">
      <ul aria-label="People" className="flex flex-col gap-4">
        {job.people.map(({ name, role, email, phone, profileUrl }, index) => {
          const mail = email && getContactLink('EMAIL', email);
          const call = phone && getContactLink('PHONE', phone);
          return (
            <li key={index} className="flex flex-col gap-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium">{name}</span>
                <Badge variant="outline">{PERSON_ROLE_LABELS[role]}</Badge>
              </div>
              <div className="flex flex-wrap gap-x-4 gap-y-1 empty:hidden">
                {mail && (
                  <a href={mail.href} className="underline underline-offset-4">
                    {email}
                  </a>
                )}
                {call && (
                  <a href={call.href} className="underline underline-offset-4">
                    {phone}
                  </a>
                )}
                {profileUrl && <WebLink href={profileUrl}>Profile</WebLink>}
              </div>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

/** Newest first, down to when the job was added. */
function StatusHistory({ job }: { job: JobResponse }) {
  return (
    <Section title="Status history">
      <ol aria-label="Status history" className="flex flex-col gap-3">
        {[...job.statusChanges].reverse().map((change, index) => (
          <li
            key={index}
            className="flex flex-wrap items-center gap-x-3 gap-y-1"
          >
            {change.fromStatus ? 'Changed to' : 'Added as'}
            <JobStatusBadge status={change.toStatus} />
            <time dateTime={change.changedAt} className="text-muted-foreground">
              {formatDateTime(change.changedAt)}
            </time>
          </li>
        ))}
      </ol>
    </Section>
  );
}
