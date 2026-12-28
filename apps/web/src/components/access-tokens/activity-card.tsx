'use client';

import { useCallback, useState } from 'react';
import { BotIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty';
import { FieldError } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import { useRequest } from '@/hooks/use-request';
import { getErrorMessage } from '@/lib/api-error';
import { listToolCalls } from '@/lib/tool-calls-api';
import { ActivityRow } from './activity-row';

/** What AI agents did with the user's tokens. */
export function ActivityCard() {
  const { data, error, reload, setData } = useRequest(
    useCallback((signal: AbortSignal) => listToolCalls(undefined, signal), []),
  );
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState('');

  const showMore = async (cursor: string) => {
    setIsLoadingMore(true);
    setMoreError('');
    try {
      const older = await listToolCalls(cursor);
      setData((latest) => ({
        ...older,
        items: [...(latest?.items ?? []), ...older.items],
      }));
    } catch (err) {
      setMoreError(getErrorMessage(err));
    } finally {
      setIsLoadingMore(false);
    }
  };

  return (
    <Card role="region" aria-label="Recent activity">
      <CardHeader>
        <CardTitle>Recent activity</CardTitle>
        <CardDescription>
          What your tokens were used for in the last 30 days.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-4">
        {!data && !error && <Spinner className="mx-auto my-8" />}
        {!data && error && (
          <div className="flex flex-col items-start gap-3">
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
            <Button variant="outline" onClick={reload}>
              Try again
            </Button>
          </div>
        )}
        {data?.items.length === 0 && (
          <Empty className="border">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <BotIcon />
              </EmptyMedia>
              <EmptyTitle>No activity yet</EmptyTitle>
              <EmptyDescription>
                When Claude searches, adds or changes your jobs, it shows here.
              </EmptyDescription>
            </EmptyHeader>
          </Empty>
        )}
        {data && data.items.length > 0 && (
          <ul aria-label="Recent activity" className="divide-y">
            {data.items.map((call) => (
              <ActivityRow key={call.id} call={call} />
            ))}
          </ul>
        )}
        <FieldError>{moreError}</FieldError>
        {data?.nextCursor && (
          <Button
            variant="outline"
            size="sm"
            className="self-center"
            disabled={isLoadingMore}
            onClick={() => void showMore(data.nextCursor as string)}
          >
            {isLoadingMore ? 'Loading...' : 'Show more'}
          </Button>
        )}
      </CardContent>
    </Card>
  );
}
