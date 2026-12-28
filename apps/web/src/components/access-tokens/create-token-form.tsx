'use client';

import { FormEvent, useState } from 'react';
import {
  createAccessTokenSchema,
  DEFAULT_TOKEN_DAYS,
  type CreatedAccessTokenResponse,
  type Permission,
} from '@easy-reachout-ai/shared';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
  FieldTitle,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';
import { Spinner } from '@/components/ui/spinner';
import { createAccessToken } from '@/lib/access-tokens-api';
import { getErrorMessage } from '@/lib/api-error';
import { formatTime } from '@/lib/format-date';
import { DAY_MS, PERMISSIONS } from './token-display';

const EXPIRY_CHOICES = [
  { days: 30, label: '30 days' },
  { days: DEFAULT_TOKEN_DAYS, label: `${DEFAULT_TOKEN_DAYS} days` },
  { days: 180, label: '180 days' },
  { days: 365, label: '1 year' },
];

interface CreateTokenFormProps {
  onCreated: (token: CreatedAccessTokenResponse) => void;
  onCancel: () => void;
}

export function CreateTokenForm({ onCreated, onCancel }: CreateTokenFormProps) {
  const [name, setName] = useState('');
  const [permissions, setPermissions] = useState<Permission[]>(
    PERMISSIONS.map(({ value }) => value),
  );
  const [expiresInDays, setExpiresInDays] = useState(DEFAULT_TOKEN_DAYS);
  const [fieldErrors, setFieldErrors] = useState<{
    name?: string[];
    permissions?: string[];
  }>({});
  const [error, setError] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSaving) return;
    setError('');

    const input = createAccessTokenSchema.safeParse({
      name,
      permissions,
      expiresInDays,
    });
    if (!input.success) {
      setFieldErrors(input.error.flatten().fieldErrors);
      return;
    }
    setFieldErrors({});

    setIsSaving(true);
    try {
      onCreated(await createAccessToken(input.data));
    } catch (err) {
      setError(getErrorMessage(err));
      setIsSaving(false);
    }
  };

  const endsOn = new Date(Date.now() + expiresInDays * DAY_MS).toISOString();

  return (
    <form
      aria-label="Create token"
      className="rounded-lg border p-4"
      noValidate
      onSubmit={(e) => void handleSubmit(e)}
    >
      <FieldGroup>
        {error && (
          <Alert variant="destructive">
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <Field invalid={!!fieldErrors.name}>
          <FieldLabel htmlFor="token-name">Name</FieldLabel>
          <Input
            id="token-name"
            placeholder="My token"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            disabled={isSaving}
            autoComplete="off"
          />
          <FieldDescription>
            Something you&apos;ll recognise later, such as where you&apos;ll use
            it.
          </FieldDescription>
          <FieldError>{fieldErrors.name?.[0]}</FieldError>
        </Field>

        <FieldSet>
          <FieldLegend variant="label">What can it do?</FieldLegend>
          <FieldGroup data-slot="checkbox-group">
            {PERMISSIONS.map(({ value, title, description }) => (
              <FieldLabel key={value} htmlFor={`permission-${value}`}>
                <Field orientation="horizontal">
                  <Checkbox
                    id={`permission-${value}`}
                    checked={permissions.includes(value)}
                    onCheckedChange={(checked) =>
                      setPermissions((chosen) =>
                        checked
                          ? [...chosen, value]
                          : chosen.filter((other) => other !== value),
                      )
                    }
                    disabled={isSaving}
                  />
                  <FieldContent>
                    <FieldTitle>{title}</FieldTitle>
                    <FieldDescription>{description}</FieldDescription>
                  </FieldContent>
                </Field>
              </FieldLabel>
            ))}
          </FieldGroup>
          <FieldError>{fieldErrors.permissions?.[0]}</FieldError>
        </FieldSet>

        <Field>
          <FieldLabel htmlFor="token-expiry">
            How long should it work?
          </FieldLabel>
          <NativeSelect
            id="token-expiry"
            value={expiresInDays}
            onChange={(e) => setExpiresInDays(Number(e.target.value))}
            disabled={isSaving}
          >
            {EXPIRY_CHOICES.map(({ days, label }) => (
              <NativeSelectOption key={days} value={days}>
                {label}
              </NativeSelectOption>
            ))}
          </NativeSelect>
          <FieldDescription>
            Stops working on {formatTime(endsOn)}
          </FieldDescription>
        </Field>

        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={isSaving}>
            {isSaving && <Spinner data-icon="inline-start" />}
            {isSaving ? 'Creating...' : 'Create token'}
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
      </FieldGroup>
    </form>
  );
}
