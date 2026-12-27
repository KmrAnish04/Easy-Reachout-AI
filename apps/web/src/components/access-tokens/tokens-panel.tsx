'use client';

import { useState } from 'react';
import type { CreatedAccessTokenResponse } from '@easy-reachout-ai/shared';
import { KeyRoundIcon } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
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
import { Spinner } from '@/components/ui/spinner';
import { useRequest } from '@/hooks/use-request';
import { getAccessTokens } from '@/lib/access-tokens-api';
import { CreateTokenForm } from './create-token-form';
import { NewTokenCard } from './new-token-card';
import { TokenRow } from './token-row';

export function TokensPanel() {
  const { data, error, reload, setData } = useRequest(getAccessTokens);
  const [isCreating, setIsCreating] = useState(false);
  // Kept here only until "Done": the API never returns the token again.
  const [created, setCreated] = useState<CreatedAccessTokenResponse | null>(
    null,
  );

  if (!data) {
    if (!error) return <Spinner className="mx-auto my-8" />;
    return (
      <div className="flex flex-col items-start gap-3">
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={reload}>
          Try again
        </Button>
      </div>
    );
  }

  return (
    <>
      {created && (
        <NewTokenCard token={created} onDone={() => setCreated(null)} />
      )}
      <Card>
        <CardHeader>
          <CardTitle>Your tokens</CardTitle>
          <CardDescription>
            Use one for each app, so you can see which one made a change and
            revoke it on its own.
          </CardDescription>
          {!isCreating && !created && (
            <CardAction>
              <Button size="sm" onClick={() => setIsCreating(true)}>
                Create token
              </Button>
            </CardAction>
          )}
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          {isCreating && (
            <CreateTokenForm
              onCreated={(newToken) => {
                const { token: _secret, ...saved } = newToken;
                setData((tokens) => [saved, ...(tokens ?? [])]);
                setCreated(newToken);
                setIsCreating(false);
              }}
              onCancel={() => setIsCreating(false)}
            />
          )}
          {data.length > 0 ? (
            <ul className="divide-y">
              {data.map((token) => (
                <TokenRow
                  key={token.id}
                  token={token}
                  onRevoked={(id) => {
                    setData(
                      (tokens) => tokens?.filter((t) => t.id !== id) ?? null,
                    );
                    // Don't offer to copy a token that no longer works.
                    setCreated((latest) => (latest?.id === id ? null : latest));
                  }}
                />
              ))}
            </ul>
          ) : (
            !isCreating && (
              <Empty className="border">
                <EmptyHeader>
                  <EmptyMedia variant="icon">
                    <KeyRoundIcon />
                  </EmptyMedia>
                  <EmptyTitle>No tokens yet</EmptyTitle>
                  <EmptyDescription>
                    Create one, then add it to Claude to connect it to your
                    jobs.
                  </EmptyDescription>
                </EmptyHeader>
              </Empty>
            )
          )}
        </CardContent>
      </Card>
    </>
  );
}
