'use client';

import { useId, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import type { ToolCallResponse } from '@easy-reachout-ai/shared';
import { CheckIcon, ChevronDownIcon, CopyIcon } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { formatDateTime } from '@/lib/format-date';
import { cn } from '@/lib/utils';
import { describeResult, describeTool } from './activity-display';

export function ActivityRow({ call }: { call: ToolCallResponse }) {
  const { tool, result, error, token, job, createdAt } = call;
  const [isOpen, setIsOpen] = useState(false);
  const detailsId = useId();
  const { label, variant } = describeResult(result);
  const time = formatDateTime(createdAt);

  return (
    <li className="flex flex-col gap-3 py-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1 wrap-anywhere">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-medium">{describeTool(tool)}</span>
            <Badge variant={variant}>{label}</Badge>
          </div>
          {job && (
            <Link
              href={`/jobs/${job.id}`}
              className="self-start underline underline-offset-4"
            >
              {[job.title, job.company].filter(Boolean).join(', ')}
            </Link>
          )}
          {result === 'possible_duplicate' && (
            <p>Not saved: you have a job with this title and company.</p>
          )}
          {error && <p className="text-destructive">{error}</p>}
          <p className="flex flex-wrap gap-x-5 text-muted-foreground">
            {token && <span>{token.name}</span>}
            <time dateTime={createdAt}>{time}</time>
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          aria-expanded={isOpen}
          aria-controls={isOpen ? detailsId : undefined}
          aria-label={`Details of ${describeTool(tool)}, ${time}`}
          onClick={() => setIsOpen(!isOpen)}
        >
          Details
          <ChevronDownIcon
            data-icon="inline-end"
            className={cn('transition-transform', isOpen && 'rotate-180')}
          />
        </Button>
      </div>
      {isOpen && <Details id={detailsId} call={call} />}
    </li>
  );
}

function Details({ id, call }: { id: string; call: ToolCallResponse }) {
  const { tool, token, requestId } = call;
  const idText = useRef<HTMLSpanElement>(null);
  const [copy, setCopy] = useState<'copied' | 'failed' | null>(null);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(requestId);
      setCopy('copied');
    } catch {
      // The browser can refuse, so make copying by hand easy.
      if (idText.current) {
        window.getSelection()?.selectAllChildren(idText.current);
      }
      setCopy('failed');
    }
  };

  return (
    <div id={id} className="flex flex-col gap-2 rounded-xl bg-muted/50 p-4">
      <dl className="flex flex-col gap-2">
        <Fact name="Tool">
          <span className="font-mono">{tool}</span>
        </Fact>
        {token && (
          <Fact name="Token">
            {token.name}, ending in{' '}
            <span className="font-mono">{token.last4}</span>
          </Fact>
        )}
        <Fact name="Request id">
          <span ref={idText} className="font-mono">
            {requestId}
          </span>
        </Fact>
      </dl>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <p className="text-muted-foreground">
          Claude gets the same id, so you can find this call in the chat.
        </p>
        <Button variant="outline" size="sm" onClick={() => void handleCopy()}>
          {copy === 'copied' ? (
            <CheckIcon data-icon="inline-start" />
          ) : (
            <CopyIcon data-icon="inline-start" />
          )}
          {copy === 'copied' ? 'Copied' : 'Copy id'}
        </Button>
      </div>
      <p role="status" className="sr-only">
        {copy === 'copied' && 'Request id copied'}
      </p>
      <FieldError>
        {copy === 'failed' &&
          "Your browser didn't allow it. Copy the selected id yourself."}
      </FieldError>
    </div>
  );
}

function Fact({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex flex-wrap gap-x-3">
      <dt className="w-22 shrink-0 text-muted-foreground">{name}</dt>
      <dd className="min-w-0 wrap-anywhere">{children}</dd>
    </div>
  );
}
