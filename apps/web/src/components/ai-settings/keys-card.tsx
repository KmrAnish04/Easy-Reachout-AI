'use client';

import { useState } from 'react';
import type {
  AiCatalogProvider,
  AiCredentialResponse,
} from '@easy-reachout-ai/shared';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { AddKeyForm } from './add-key-form';
import { KeyRow } from './key-row';

interface KeysCardProps {
  catalog: AiCatalogProvider[];
  keys: AiCredentialResponse[];
  /** Ids of the keys that the saved model choices use. */
  usedKeyIds: string[];
  onAdded: (key: AiCredentialResponse) => void;
  onVerified: (key: AiCredentialResponse) => void;
  onRemoved: (id: string) => void;
}

export function KeysCard({
  catalog,
  keys,
  usedKeyIds,
  onAdded,
  onVerified,
  onRemoved,
}: KeysCardProps) {
  const [isAdding, setIsAdding] = useState(false);

  return (
    <Card>
      <CardHeader>
        <CardTitle>Your keys</CardTitle>
        <CardDescription>
          Keys from your own AI provider accounts. The provider bills you.
        </CardDescription>
        {!isAdding && (
          <CardAction>
            <Button size="sm" onClick={() => setIsAdding(true)}>
              Add a key
            </Button>
          </CardAction>
        )}
      </CardHeader>
      <CardContent className="space-y-4">
        {isAdding && (
          <AddKeyForm
            catalog={catalog}
            onAdded={(key) => {
              onAdded(key);
              setIsAdding(false);
            }}
            onCancel={() => setIsAdding(false)}
          />
        )}
        {keys.length > 0 ? (
          <ul className="divide-y">
            {keys.map((key) => (
              <KeyRow
                key={key.id}
                credential={key}
                providerName={
                  catalog.find((p) => p.id === key.providerId)?.name ??
                  key.providerId
                }
                isInUse={usedKeyIds.includes(key.id)}
                onVerified={onVerified}
                onRemoved={onRemoved}
              />
            ))}
          </ul>
        ) : (
          !isAdding && (
            <p className="text-sm text-muted-foreground">No keys yet.</p>
          )
        )}
      </CardContent>
    </Card>
  );
}
