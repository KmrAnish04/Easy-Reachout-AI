'use client';

import { FormEvent, useState } from 'react';
import {
  aiSettingsSchema,
  type AiCatalogProvider,
  type AiCredentialResponse,
  type AiModelChoice,
  type AiSettings,
} from '@easy-reachout-ai/shared';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
} from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { Switch } from '@/components/ui/switch';
import { saveAiSettings } from '@/lib/ai-api';
import { getErrorMessage } from '@/lib/api-error';
import { ModelPicker, type Tier } from './model-picker';

const TIERS: Tier[] = ['FAST', 'SMART'];

const MODES = [
  {
    value: 'PLATFORM',
    title: "The app's AI",
    description: 'Nothing to set up. Includes a monthly budget.',
  },
  {
    value: 'BYOK',
    title: 'Your own key',
    description: 'You pick the models, and your provider bills you.',
  },
] as const;

interface PreferencesCardProps {
  catalog: AiCatalogProvider[];
  keys: AiCredentialResponse[];
  saved: AiSettings;
  /** The settings as edited, not saved yet. */
  draft: AiSettings;
  onChange: (draft: AiSettings) => void;
  onSaved: (settings: AiSettings) => void;
}

export function PreferencesCard({
  catalog,
  keys,
  saved,
  draft,
  onChange,
  onSaved,
}: PreferencesCardProps) {
  const [isSaving, setIsSaving] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const isBlank = (tier: Tier) =>
    draft.models[tier]?.customModelName?.trim() === '';
  const missing = TIERS.filter((tier) => !draft.models[tier]);
  // With no keys at all, the fallback covers for the missing models too.
  const isCovered = keys.length === 0 && draft.allowPlatformFallback;

  const change = (next: Partial<AiSettings>) => {
    setError('');
    setMessage('');
    onChange({ ...draft, ...next });
  };
  const changeModel = (tier: Tier, choice: AiModelChoice | null) =>
    change({ models: { ...draft.models, [tier]: choice } });

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSaving) return;
    setError('');
    setMessage('');

    const input = aiSettingsSchema.safeParse(draft);
    if (!input.success) {
      setShowErrors(true);
      // The field that is wrong is hidden in the other mode.
      setError('Enter a model name for your custom endpoint, or pick no key.');
      return;
    }
    setShowErrors(false);

    setIsSaving(true);
    try {
      onSaved(await saveAiSettings(input.data));
      setMessage('Saved.');
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} aria-label="AI preferences">
      <Card>
        <CardHeader>
          <CardTitle>Which AI to use</CardTitle>
          <CardDescription>
            For everything the app does with AI.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <RadioGroup
            aria-label="Which AI to use"
            className="sm:grid-cols-2"
            value={draft.mode}
            onValueChange={(mode) =>
              change({ mode: mode as AiSettings['mode'] })
            }
            disabled={isSaving}
          >
            {MODES.map(({ value, title, description }) => (
              <FieldLabel key={value} htmlFor={`mode-${value}`}>
                <Field orientation="horizontal">
                  <FieldContent>
                    <FieldTitle>{title}</FieldTitle>
                    <FieldDescription>{description}</FieldDescription>
                  </FieldContent>
                  <RadioGroupItem value={value} id={`mode-${value}`} />
                </Field>
              </FieldLabel>
            ))}
          </RadioGroup>

          {draft.mode === 'BYOK' && (
            <>
              <Field orientation="horizontal">
                <FieldContent>
                  <FieldLabel htmlFor="fallback">
                    Fall back to the app&apos;s AI
                  </FieldLabel>
                  <FieldDescription>
                    When your key is missing or stopped working. This uses your
                    monthly budget.
                  </FieldDescription>
                </FieldContent>
                <Switch
                  id="fallback"
                  checked={draft.allowPlatformFallback}
                  onCheckedChange={(allowPlatformFallback) =>
                    change({ allowPlatformFallback })
                  }
                  disabled={isSaving}
                />
              </Field>

              {keys.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Add a key below to pick your models.
                </p>
              ) : (
                TIERS.map((tier) => (
                  <ModelPicker
                    key={tier}
                    tier={tier}
                    catalog={catalog}
                    keys={keys}
                    choice={draft.models[tier]}
                    error={
                      showErrors && isBlank(tier)
                        ? 'Enter a model name'
                        : undefined
                    }
                    disabled={isSaving}
                    onChange={(choice) => changeModel(tier, choice)}
                  />
                ))
              )}

              {missing.length > 0 && !isCovered && (
                <Alert>
                  <AlertDescription>
                    {missing.length === TIERS.length
                      ? 'AI features won’t work until you pick a model.'
                      : `Features that need the ${missing[0].toLowerCase()} model won’t work until you pick one.`}
                  </AlertDescription>
                </Alert>
              )}
            </>
          )}

          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </CardContent>
        <CardFooter className="gap-3">
          <Button
            type="submit"
            disabled={isSaving || isSameSettings(draft, saved)}
          >
            {isSaving ? 'Saving...' : 'Save changes'}
          </Button>
          <p role="status" className="text-sm text-muted-foreground">
            {message}
          </p>
        </CardFooter>
      </Card>
    </form>
  );
}

function isSameSettings(a: AiSettings, b: AiSettings): boolean {
  return (
    a.mode === b.mode &&
    a.allowPlatformFallback === b.allowPlatformFallback &&
    TIERS.every((tier) => isSameChoice(a.models[tier], b.models[tier]))
  );
}

function isSameChoice(a: AiModelChoice | null, b: AiModelChoice | null) {
  return (
    a?.credentialId === b?.credentialId &&
    a?.modelId === b?.modelId &&
    a?.customModelName === b?.customModelName
  );
}
