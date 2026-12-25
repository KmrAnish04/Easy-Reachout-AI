'use client';

import { useCallback, useEffect, useState } from 'react';
import type {
  AiCatalogProvider,
  AiCredentialResponse,
  AiSettings,
  AiUsage,
} from '@easy-reachout-ai/shared';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import {
  getAiCatalog,
  getAiKeys,
  getAiSettings,
  getAiUsage,
} from '@/lib/ai-api';
import { getErrorMessage } from '@/lib/api-error';
import { KeysCard } from './keys-card';
import { PreferencesCard } from './preferences-card';
import { UsageCard } from './usage-card';

interface PanelData {
  catalog: AiCatalogProvider[];
  keys: AiCredentialResponse[];
  usage: AiUsage;
  saved: AiSettings;
  draft: AiSettings;
}

export function AiSettingsPanel() {
  const [data, setData] = useState<PanelData | null>(null);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const [catalog, keys, usage, saved] = await Promise.all([
        getAiCatalog(),
        getAiKeys(),
        getAiUsage(),
        getAiSettings(),
      ]);
      setData({ catalog, keys, usage, saved, draft: saved });
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (error) {
    return (
      <div className="space-y-3">
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
        <Button variant="outline" onClick={() => void load()}>
          Try again
        </Button>
      </div>
    );
  }
  if (!data) return <Spinner className="mx-auto my-8" />;

  // Callbacks can finish after other changes, so they start from the latest.
  const update = (change: (data: PanelData) => Partial<PanelData>) =>
    setData((latest) => latest && { ...latest, ...change(latest) });

  const { catalog, keys, usage, saved, draft } = data;
  return (
    <>
      <PreferencesCard
        catalog={catalog}
        keys={keys}
        saved={saved}
        draft={draft}
        onChange={(next) => update(() => ({ draft: next }))}
        onSaved={(settings) =>
          update(() => ({ saved: settings, draft: settings }))
        }
      />
      <KeysCard
        catalog={catalog}
        keys={keys}
        usedKeyIds={Object.values(saved.models).flatMap((choice) =>
          choice ? [choice.credentialId] : [],
        )}
        onAdded={(key) => update((d) => ({ keys: [...d.keys, key] }))}
        onVerified={(key) =>
          update((d) => ({
            keys: d.keys.map((old) => (old.id === key.id ? key : old)),
          }))
        }
        onRemoved={(id) =>
          // The API drops choices whose key was removed, so do the same here.
          update((d) => ({
            keys: d.keys.filter((key) => key.id !== id),
            saved: withoutKey(d.saved, id),
            draft: withoutKey(d.draft, id),
          }))
        }
      />
      {(draft.mode === 'PLATFORM' || draft.allowPlatformFallback) && (
        <UsageCard usage={usage} />
      )}
    </>
  );
}

function withoutKey(settings: AiSettings, id: string): AiSettings {
  const { FAST, SMART } = settings.models;
  return {
    ...settings,
    models: {
      FAST: FAST?.credentialId === id ? null : FAST,
      SMART: SMART?.credentialId === id ? null : SMART,
    },
  };
}
