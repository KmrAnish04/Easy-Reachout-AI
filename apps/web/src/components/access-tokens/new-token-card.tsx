'use client';

import { useEffect, useRef, useState } from 'react';
import type { CreatedAccessTokenResponse } from '@easy-reachout-ai/shared';
import { CheckIcon, CopyIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';

interface NewTokenCardProps {
  token: CreatedAccessTokenResponse;
  onDone: () => void;
}

/** The only place a token is ever shown. */
export function NewTokenCard({ token, onDone }: NewTokenCardProps) {
  // On the row, because Input doesn't pass a ref on.
  const row = useRef<HTMLDivElement>(null);
  const [copy, setCopy] = useState<'copied' | 'failed' | null>(null);

  // On a phone, the end of the form is well below this.
  useEffect(() => {
    // Not returned: newer browsers give a promise, which React can't take.
    void row.current?.scrollIntoView({ block: 'center' });
  }, []);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(token.token);
      setCopy('copied');
    } catch {
      // The browser can refuse, so make copying by hand easy.
      row.current?.querySelector('input')?.select();
      setCopy('failed');
    }
  };

  return (
    <Card role="region" aria-label="New token">
      <CardHeader>
        <CardTitle className="break-words">
          &quot;{token.name}&quot; is ready
        </CardTitle>
        <CardDescription>
          Copy the token now. For your safety, it&apos;s never shown again.
        </CardDescription>
      </CardHeader>
      <CardContent className="flex flex-col gap-2">
        <div ref={row} className="flex flex-col gap-2 sm:flex-row">
          <Input
            aria-label="New access token"
            className="font-mono"
            value={token.token}
            readOnly
            onFocus={(e) => e.target.select()}
          />
          {/* The form that had the focus is gone, and this comes next. */}
          <Button autoFocus onClick={() => void handleCopy()}>
            {copy === 'copied' ? (
              <CheckIcon data-icon="inline-start" />
            ) : (
              <CopyIcon data-icon="inline-start" />
            )}
            {copy === 'copied' ? 'Copied' : 'Copy token'}
          </Button>
        </div>
        <p role="status" className="sr-only">
          {copy === 'copied' && 'Token copied'}
        </p>
        <FieldError>
          {copy === 'failed' &&
            "Your browser didn't allow it. Copy the selected token yourself."}
        </FieldError>
      </CardContent>
      <CardFooter className="flex-wrap justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          Treat it like a password. If someone else sees it, revoke it.
        </p>
        <Button variant="outline" onClick={onDone}>
          Done
        </Button>
      </CardFooter>
    </Card>
  );
}
