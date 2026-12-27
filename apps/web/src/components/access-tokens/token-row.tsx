'use client';

import { useState } from 'react';
import type { AccessTokenResponse } from '@easy-reachout-ai/shared';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { FieldError } from '@/components/ui/field';
import { revokeAccessToken } from '@/lib/access-tokens-api';
import { getErrorMessage } from '@/lib/api-error';
import { formatDateTime, formatTime } from '@/lib/format-date';
import {
  describeDaysLeft,
  describePermissions,
  expiryOf,
} from './token-display';

interface TokenRowProps {
  token: AccessTokenResponse;
  onRevoked: (id: string) => void;
}

export function TokenRow({ token, onRevoked }: TokenRowProps) {
  const { id, name, last4, permissions, expiresAt, lastUsedAt } = token;
  const { isExpired, daysLeft } = expiryOf(expiresAt);
  const [isConfirming, setIsConfirming] = useState(false);
  const [isRevoking, setIsRevoking] = useState(false);
  const [error, setError] = useState('');

  // An expired token has already stopped working, so there's less at stake.
  const verb = isExpired ? 'Remove' : 'Revoke';

  const handleRevoke = async () => {
    setIsRevoking(true);
    setError('');
    try {
      await revokeAccessToken(id);
      onRevoked(id);
    } catch (err) {
      setError(getErrorMessage(err));
      setIsConfirming(false);
      setIsRevoking(false);
    }
  };

  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-4">
      <div className="flex min-w-0 flex-[1_1_15rem] flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="min-w-0 font-medium break-words">{name}</span>
          {isExpired && <Badge variant="secondary">Expired</Badge>}
          {daysLeft !== null && (
            <Badge variant="warning">{describeDaysLeft(daysLeft)}</Badge>
          )}
        </div>
        <p className="text-sm text-muted-foreground">
          {describePermissions(permissions)}, ending in{' '}
          <span className="font-mono">{last4}</span>
        </p>
        <p className="flex flex-wrap gap-x-5 text-sm text-muted-foreground">
          <span>
            {lastUsedAt
              ? `Last used ${formatDateTime(lastUsedAt)}`
              : 'Never used'}
          </span>
          <span>
            {isExpired ? 'Expired' : 'Expires'} {formatTime(expiresAt)}
          </span>
        </p>
        <FieldError>{error}</FieldError>
      </div>

      <AlertDialog
        open={isConfirming}
        onOpenChange={(open) => !isRevoking && setIsConfirming(open)}
      >
        <AlertDialogTrigger
          render={<Button variant="destructive" size="sm" />}
          aria-label={`${verb} ${name}`}
        >
          {verb}
        </AlertDialogTrigger>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{verb} this token?</AlertDialogTitle>
            <AlertDialogDescription className="break-words">
              {`"${name}" (ending in ${last4}) `}
              {isExpired
                ? 'has already stopped working. This takes it off your list.'
                : "will stop working at once, and any app that uses it loses access to your jobs. You can't undo this, but you can create a new token."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isRevoking}>Cancel</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              onClick={() => void handleRevoke()}
              disabled={isRevoking}
            >
              {isRevoking ? 'Working...' : `${verb} token`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </li>
  );
}
