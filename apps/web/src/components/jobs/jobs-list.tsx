'use client';

import { useCallback } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from '@/components/ui/empty';
import { Spinner } from '@/components/ui/spinner';
import { useRequest } from '@/hooks/use-request';
import {
  hasFilters,
  NO_FILTERS,
  parseJobFilters,
  toFollowUpsQuery,
  toJobQuery,
  type JobFilters,
} from '@/lib/job-filters';
import { changeJobStatus, listJobs } from '@/lib/jobs-api';
import { getToday } from '@/lib/today';
import { cn } from '@/lib/utils';
import { FollowUpsCard } from './follow-ups-card';
import { JobFiltersBar } from './job-filters-bar';
import type { ChangeStatus } from './job-status-menu';
import { JobsTable } from './jobs-table';

const toHref = (filters: JobFilters) => {
  const query = toJobQuery(filters);
  return query ? `/jobs?${query}` : '/jobs';
};

export function JobsList() {
  const filters = parseJobFilters(useSearchParams());
  const query = toJobQuery(filters);
  const today = getToday();

  const list = useRequest(
    useCallback(
      async (signal: AbortSignal) => ({
        ...(await listJobs(query, signal)),
        query,
      }),
      [query],
    ),
  );
  const followUps = useRequest(
    useCallback(
      (signal: AbortSignal) => listJobs(toFollowUpsQuery(today), signal),
      [today],
    ),
  );

  const changeFilters = (changes: Partial<JobFilters>) => {
    // The address is always up to date; `filters` can be one render behind.
    const latest = parseJobFilters(new URLSearchParams(window.location.search));
    // Replacing keeps Back for leaving the list, not for undoing each filter.
    window.history.replaceState(
      null,
      '',
      toHref({ ...latest, page: 1, ...changes }),
    );
  };

  const changeStatus: ChangeStatus = async (job, status) => {
    const updated = await changeJobStatus(job.id, {
      status,
      today: getToday(),
    });
    // The row stays put even if it no longer fits the filters, so a wrong click
    // is easy to undo.
    list.setData(
      (latest) =>
        latest && {
          ...latest,
          items: latest.items.map((item) =>
            item.id === updated.id ? updated : item,
          ),
        },
    );
    followUps.reload();
  };

  const retry = () => {
    list.reload();
    followUps.reload();
  };

  const error = list.error || followUps.error;
  const { data } = list;
  // Goes by the filters this data was loaded with. The ones in the address may
  // have just been cleared, and then no jobs doesn't mean there are none.
  const isUnused =
    data?.total === 0 &&
    !hasFilters(parseJobFilters(new URLSearchParams(data.query)));

  return (
    <div className="@container flex flex-col gap-4">
      {error && (
        <div className="flex flex-col items-start gap-3">
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
          <Button variant="outline" onClick={retry}>
            Try again
          </Button>
        </div>
      )}

      {followUps.data && followUps.data.items.length > 0 && (
        <FollowUpsCard
          jobs={followUps.data.items}
          total={followUps.data.total}
          today={today}
        />
      )}

      {!isUnused && (
        <JobFiltersBar filters={filters} onChange={changeFilters} />
      )}

      {!data && list.isLoading && <Spinner className="mx-auto my-8" />}
      {data && !list.error && (
        <div
          aria-busy={list.isLoading}
          className={cn(
            'flex flex-col gap-4 transition-opacity',
            list.isLoading && 'opacity-60',
          )}
        >
          {!isUnused && (
            <p role="status" className="text-sm text-muted-foreground">
              {data.total === 1 ? '1 job' : `${data.total} jobs`}
            </p>
          )}
          {data.items.length > 0 ? (
            <JobsTable
              jobs={data.items}
              today={today}
              onStatusChange={changeStatus}
            />
          ) : (
            <NoJobs
              isUnused={isUnused}
              isPastLastPage={data.total > 0}
              firstPage={toHref({ ...filters, page: 1 })}
              onClear={() => changeFilters(NO_FILTERS)}
            />
          )}
          {data.items.length > 0 && (
            <Pages
              page={data.page}
              count={Math.ceil(data.total / data.pageSize)}
              hrefOf={(page) => toHref({ ...filters, page })}
            />
          )}
        </div>
      )}
    </div>
  );
}

function NoJobs({
  isUnused,
  isPastLastPage,
  firstPage,
  onClear,
}: {
  isUnused: boolean;
  isPastLastPage: boolean;
  firstPage: string;
  onClear: () => void;
}) {
  if (isPastLastPage) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>No jobs on this page</EmptyTitle>
        </EmptyHeader>
        <EmptyContent>
          <Link
            href={firstPage}
            className={buttonVariants({ variant: 'outline' })}
          >
            Go to the first page
          </Link>
        </EmptyContent>
      </Empty>
    );
  }
  if (isUnused) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>No jobs yet</EmptyTitle>
          <EmptyDescription>The jobs you add will show here.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Link href="/jobs/new" className={buttonVariants()}>
            Add your first job
          </Link>
        </EmptyContent>
      </Empty>
    );
  }
  return (
    <Empty>
      <EmptyHeader>
        <EmptyTitle>No jobs match</EmptyTitle>
        <EmptyDescription>
          Try another search or fewer filters.
        </EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button variant="outline" onClick={onClear}>
          Clear search and filters
        </Button>
      </EmptyContent>
    </Empty>
  );
}

function Pages({
  page,
  count,
  hrefOf,
}: {
  page: number;
  count: number;
  hrefOf: (page: number) => string;
}) {
  if (count <= 1) return null;
  const link = buttonVariants({ variant: 'outline', size: 'sm' });
  return (
    <nav
      aria-label="Pages"
      className="flex items-center justify-center gap-3 text-sm"
    >
      {page > 1 && (
        <Link href={hrefOf(page - 1)} className={link}>
          Previous
        </Link>
      )}
      <span>
        Page {page} of {count}
      </span>
      {page < count && (
        <Link href={hrefOf(page + 1)} className={link}>
          Next
        </Link>
      )}
    </nav>
  );
}
