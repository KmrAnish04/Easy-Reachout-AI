'use client';

import { useState } from 'react';
import { ChevronDownIcon } from 'lucide-react';
import type { JobListItem, JobStatus } from '@easy-reachout-ai/shared';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FieldError } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import { getErrorMessage } from '@/lib/api-error';
import { JOB_STATUS_DISPLAY } from '@/lib/job-display';
import { JobStatusBadge } from './job-badges';

export type ChangeStatus = (
  job: JobListItem,
  status: JobStatus,
) => Promise<void>;

interface JobStatusMenuProps {
  job: JobListItem;
  onChange: ChangeStatus;
}

/** The status badge, which opens a menu to change it. */
export function JobStatusMenu({ job, onChange }: JobStatusMenuProps) {
  const [saving, setSaving] = useState<JobStatus | null>(null);
  const [error, setError] = useState('');
  const status = saving ?? job.status;

  const change = async (next: JobStatus) => {
    if (saving || next === job.status) return;
    setError('');
    setSaving(next);
    try {
      await onChange(job, next);
    } catch (err) {
      setError(getErrorMessage(err));
    }
    setSaving(null);
  };

  return (
    <div className="flex flex-col items-start gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              variant="ghost"
              size="sm"
              // Lines the badge up with the text around it.
              className="-ml-3"
              aria-label={`Status of ${job.title}: ${JOB_STATUS_DISPLAY[status].label}`}
              aria-busy={saving !== null}
            />
          }
        >
          <JobStatusBadge status={status} />
          {saving ? (
            <Spinner data-icon="inline-end" />
          ) : (
            <ChevronDownIcon data-icon="inline-end" />
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuRadioGroup
            value={status}
            onValueChange={(next: JobStatus) => void change(next)}
          >
            {(Object.keys(JOB_STATUS_DISPLAY) as JobStatus[]).map((option) => {
              const { label, icon: Icon } = JOB_STATUS_DISPLAY[option];
              return (
                <DropdownMenuRadioItem key={option} value={option} closeOnClick>
                  <Icon />
                  {label}
                </DropdownMenuRadioItem>
              );
            })}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <FieldError className="whitespace-normal">{error}</FieldError>
    </div>
  );
}
