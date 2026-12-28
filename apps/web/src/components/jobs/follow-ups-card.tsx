'use client';

import { useState } from 'react';
import Link from 'next/link';
import type { JobListItem } from '@easy-reachout-ai/shared';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDay } from '@/lib/format-date';
import { jobHref } from './jobs-table';

const SHOWN_AT_FIRST = 5;

interface FollowUpsCardProps {
  jobs: JobListItem[];
  /** Can be more than `jobs`, which has a limit. */
  total: number;
  today: string;
}

/** Next steps due today or earlier. */
export function FollowUpsCard({ jobs, total, today }: FollowUpsCardProps) {
  const [showsAll, setShowsAll] = useState(false);
  const shown = showsAll ? jobs : jobs.slice(0, SHOWN_AT_FIRST);

  return (
    <Card size="sm">
      <CardHeader>
        <CardTitle>
          <h2>Follow-ups due ({total})</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col items-start gap-3">
        <ul aria-label="Follow-ups due" className="flex w-full flex-col gap-3">
          {shown.map((job) => (
            <li
              key={job.id}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1"
            >
              <div className="min-w-0 wrap-anywhere">
                <Link
                  href={jobHref(job)}
                  className="font-medium underline-offset-4 hover:underline"
                >
                  {job.nextStep}
                </Link>
                <p className="text-muted-foreground">
                  {[job.title, job.company].filter(Boolean).join(' · ')}
                </p>
              </div>
              {job.nextStepDate === today ? (
                <Badge variant="warning">Today</Badge>
              ) : (
                <Badge variant="destructive">
                  Overdue, {job.nextStepDate && formatDay(job.nextStepDate)}
                </Badge>
              )}
            </li>
          ))}
        </ul>
        {jobs.length > SHOWN_AT_FIRST && (
          <Button
            variant="outline"
            size="sm"
            aria-expanded={showsAll}
            onClick={() => setShowsAll(!showsAll)}
          >
            {showsAll
              ? 'Show fewer'
              : `Show ${jobs.length - SHOWN_AT_FIRST} more`}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
