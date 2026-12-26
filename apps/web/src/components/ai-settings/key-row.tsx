'use client';

import { useState } from 'react';
import type { AiCredentialResponse } from '@easy-reachout-ai/shared';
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
import { removeAiKey, verifyAiKey } from '@/lib/ai-api';
import { getErrorMessage } from '@/lib/api-error';

interface KeyRowProps {
  credential: AiCredentialResponse;
  providerName: string;
  /** Whether a saved model choice uses this key. */
  isInUse: boolean;
  onVerified: (key: AiCredentialResponse) => void;
  onRemoved: (id: string) => void;
}

export function KeyRow({
  credential,
  providerName,
  isInUse,
  onVerified,
  onRemoved,
}: KeyRowProps) {
  const { id, label, last4, baseUrl, status, lastError } = credential;
  const [busy, setBusy] = useState<'verify' | 'remove' | null>(null);
  const [isConfirming, setIsConfirming] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const handleVerify = async () => {
    setBusy('verify');
    setError('');
    setMessage('');
    try {
      const checked = await verifyAiKey(id);
      onVerified(checked);
      if (checked.status === 'ACTIVE') setMessage('The provider accepts it.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const handleRemove = async () => {
    setBusy('remove');
    setError('');
    setMessage('');
    try {
      await removeAiKey(id);
      onRemoved(id);
    } catch (err) {
      setError(getErrorMessage(err));
      setIsConfirming(false);
      setBusy(null);
    }
  };

  return (
    <li className="flex flex-wrap items-start justify-between gap-3 py-3">
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-medium break-all">{label}</span>
          {status === 'ACTIVE' ? (
            <Badge variant="secondary">Working</Badge>
          ) : (
            <Badge variant="destructive">Not working</Badge>
          )}
        </div>
        <p className="text-sm break-all text-muted-foreground">
          {providerName}, ending in {last4}
          {baseUrl && `, at ${baseUrl}`}
        </p>
        {status !== 'ACTIVE' && lastError && (
          <p className="text-sm text-destructive">{lastError}</p>
        )}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <p role="status" className="text-sm text-muted-foreground empty:hidden">
          {message}
        </p>
      </div>

      <div className="flex gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => void handleVerify()}
          disabled={busy !== null}
          aria-label={`Verify ${label}`}
        >
          {busy === 'verify' ? 'Checking...' : 'Verify'}
        </Button>
        <AlertDialog
          open={isConfirming}
          onOpenChange={(open) => busy !== 'remove' && setIsConfirming(open)}
        >
          <AlertDialogTrigger
            render={<Button variant="destructive" size="sm" />}
            disabled={busy !== null}
            aria-label={`Remove ${label}`}
          >
            Remove
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Remove this key?</AlertDialogTitle>
              <AlertDialogDescription>
                {`"${label}" (ending in ${last4}) will be deleted from the app. `}
                {isInUse && 'The model choices that use it will be cleared. '}
                It keeps working at the provider until you delete it there.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel disabled={busy === 'remove'}>
                Cancel
              </AlertDialogCancel>
              <AlertDialogAction
                variant="destructive"
                onClick={() => void handleRemove()}
                disabled={busy === 'remove'}
              >
                {busy === 'remove' ? 'Removing...' : 'Remove key'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      </div>
    </li>
  );
}
