'use client';

import { FormEvent, useState } from 'react';
import {
  createAiCredentialSchema,
  type AiCatalogProvider,
  type AiCredentialResponse,
} from '@easy-reachout-ai/shared';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { addAiKey } from '@/lib/ai-api';
import { getErrorMessage } from '@/lib/api-error';

type FieldErrors = Partial<Record<'apiKey' | 'label' | 'baseUrl', string[]>>;

interface AddKeyFormProps {
  catalog: AiCatalogProvider[];
  onAdded: (key: AiCredentialResponse) => void;
  onCancel: () => void;
}

export function AddKeyForm({ catalog, onAdded, onCancel }: AddKeyFormProps) {
  const [providerId, setProviderId] = useState(catalog[0]?.id ?? '');
  const [label, setLabel] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const isCustom = catalog.find((p) => p.id === providerId)?.isCustom ?? false;

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSaving) return;
    setError('');

    const input = createAiCredentialSchema.safeParse({
      providerId,
      label,
      apiKey,
      // Other providers have a fixed URL, and the API rejects one for them.
      ...(isCustom && { baseUrl }),
    });
    if (!input.success) {
      setFieldErrors(input.error.flatten().fieldErrors);
      return;
    }
    setFieldErrors({});

    setIsSaving(true);
    try {
      onAdded(await addAiKey(input.data));
    } catch (err) {
      setError(getErrorMessage(err));
      setIsSaving(false);
    }
  };

  return (
    <form
      aria-label="Add a key"
      className="space-y-4 rounded-lg border p-4"
      noValidate
      onSubmit={(e) => void handleSubmit(e)}
    >
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      <Field>
        <FieldLabel htmlFor="key-provider">Provider</FieldLabel>
        <NativeSelect
          id="key-provider"
          value={providerId}
          onChange={(e) => {
            setProviderId(e.target.value);
            setFieldErrors({});
            setError('');
          }}
          disabled={isSaving}
        >
          {catalog.map(({ id, name }) => (
            <NativeSelectOption key={id} value={id}>
              {name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </Field>

      {isCustom && (
        <Field invalid={!!fieldErrors.baseUrl}>
          <FieldLabel htmlFor="key-base-url">Base URL</FieldLabel>
          <Input
            id="key-base-url"
            type="url"
            placeholder="https://api.example.com/v1"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            disabled={isSaving}
          />
          <FieldDescription>
            An OpenAI-compatible endpoint on a public https address.
          </FieldDescription>
          <FieldError>{fieldErrors.baseUrl?.[0]}</FieldError>
        </Field>
      )}

      <Field invalid={!!fieldErrors.label}>
        <FieldLabel htmlFor="key-label">Name</FieldLabel>
        <Input
          id="key-label"
          placeholder="My key"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          maxLength={100}
          disabled={isSaving}
          autoComplete="off"
        />
        <FieldError>{fieldErrors.label?.[0]}</FieldError>
      </Field>

      <Field invalid={!!fieldErrors.apiKey}>
        <FieldLabel htmlFor="key-value">API key</FieldLabel>
        <Input
          id="key-value"
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          disabled={isSaving}
          // Browsers ignore "off" here and offer to fill in the login password.
          autoComplete="new-password"
        />
        <FieldDescription>
          We check it with the provider, then store it encrypted. After that
          only its last 4 characters are shown.
        </FieldDescription>
        <FieldError>{fieldErrors.apiKey?.[0]}</FieldError>
      </Field>

      <div className="flex gap-2">
        <Button type="submit" disabled={isSaving}>
          {isSaving ? 'Checking the key...' : 'Save key'}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={onCancel}
          disabled={isSaving}
        >
          Cancel
        </Button>
      </div>
    </form>
  );
}
