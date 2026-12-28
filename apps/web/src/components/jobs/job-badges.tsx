import { BotIcon } from 'lucide-react';
import type {
  JobApplyMethodType,
  JobSource,
  JobStatus,
} from '@easy-reachout-ai/shared';
import { Badge } from '@/components/ui/badge';
import {
  APPLY_METHOD_DISPLAY,
  JOB_SOURCE_DISPLAY,
  JOB_STATUS_DISPLAY,
} from '@/lib/job-display';
import { cn } from '@/lib/utils';

export function JobStatusBadge({ status }: { status: JobStatus }) {
  const { label, icon: Icon, variant } = JOB_STATUS_DISPLAY[status];
  return (
    <Badge variant={variant}>
      <Icon data-icon="inline-start" />
      {label}
    </Badge>
  );
}

export function JobSourceBadge({ source }: { source: JobSource }) {
  const { label, icon: Icon, iconClassName } = JOB_SOURCE_DISPLAY[source];
  return (
    <Badge variant="outline">
      <Icon data-icon="inline-start" className={iconClassName} />
      {label}
    </Badge>
  );
}

/** Only for jobs an AI agent added. The user's own need no badge. */
export function AgentBadge() {
  return (
    <Badge variant="outline">
      <BotIcon data-icon="inline-start" className="text-info-foreground" />
      Added by agent
    </Badge>
  );
}

/** The icon alone, named for screen readers. */
export function ApplyMethodIcon({ type }: { type: JobApplyMethodType }) {
  const { label, icon: Icon, iconClassName } = APPLY_METHOD_DISPLAY[type];
  return (
    <Icon
      role="img"
      aria-label={label}
      className={cn('size-4', iconClassName)}
    />
  );
}
