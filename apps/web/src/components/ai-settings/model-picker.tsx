'use client';

import type {
  AiCatalogModel,
  AiCatalogProvider,
  AiCredentialResponse,
  AiModelChoice,
  AiSettings,
} from '@easy-reachout-ai/shared';
import { Badge } from '@/components/ui/badge';
import {
  Field,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import {
  NativeSelect,
  NativeSelectOption,
} from '@/components/ui/native-select';

export type Tier = keyof AiSettings['models'];

const TIER_TEXT: Record<Tier, { name: string; purpose: string }> = {
  FAST: { name: 'Fast model', purpose: 'For small, frequent tasks.' },
  SMART: { name: 'Smart model', purpose: 'For harder tasks, like writing.' },
};

interface ModelPickerProps {
  tier: Tier;
  catalog: AiCatalogProvider[];
  keys: AiCredentialResponse[];
  choice: AiModelChoice | null;
  /** Shown at the model name, which users type for custom endpoints. */
  error?: string;
  disabled: boolean;
  onChange: (choice: AiModelChoice | null) => void;
}

export function ModelPicker({
  tier,
  catalog,
  keys,
  choice,
  error,
  disabled,
  onChange,
}: ModelPickerProps) {
  const { name, purpose } = TIER_TEXT[tier];
  const providerOf = (credentialId: string) => {
    const key = keys.find(({ id }) => id === credentialId);
    return catalog.find(({ id }) => id === key?.providerId);
  };
  const provider = choice ? providerOf(choice.credentialId) : undefined;
  const model = provider?.models.find(({ id }) => id === choice?.modelId);

  const handleKeyChange = (credentialId: string) => {
    const next = providerOf(credentialId);
    if (!next) return onChange(null);
    if (next.isCustom) {
      return onChange({ credentialId, modelId: null, customModelName: '' });
    }
    // Start with a model meant for this tier.
    const offered = next.models.filter((m) => m.status !== 'RETIRED');
    const suggested =
      offered.find((m) => m.tier === tier && m.status === 'ACTIVE') ??
      offered[0];
    onChange(
      suggested
        ? { credentialId, modelId: suggested.id, customModelName: null }
        : null,
    );
  };

  return (
    <FieldSet className="rounded-lg border p-4">
      <FieldLegend variant="label" className="mb-0 px-1">
        {name}
      </FieldLegend>
      <p className="text-sm text-muted-foreground">{purpose}</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <Field>
          <FieldLabel htmlFor={`${tier}-key`}>Key</FieldLabel>
          <NativeSelect
            id={`${tier}-key`}
            value={choice?.credentialId ?? ''}
            onChange={(e) => handleKeyChange(e.target.value)}
            disabled={disabled}
          >
            <NativeSelectOption value="">None</NativeSelectOption>
            {keys.map(({ id, label, last4, status }) => (
              <NativeSelectOption
                key={id}
                value={id}
                disabled={status !== 'ACTIVE'}
              >
                {`${label} (${last4})${status === 'ACTIVE' ? '' : ', not working'}`}
              </NativeSelectOption>
            ))}
          </NativeSelect>
        </Field>

        {choice &&
          (provider?.isCustom ? (
            <Field invalid={!!error}>
              <FieldLabel htmlFor={`${tier}-model`}>Model name</FieldLabel>
              <Input
                id={`${tier}-model`}
                placeholder="As the endpoint calls it"
                value={choice.customModelName ?? ''}
                onChange={(e) =>
                  onChange({ ...choice, customModelName: e.target.value })
                }
                maxLength={200}
                disabled={disabled}
              />
              <FieldError>{error}</FieldError>
            </Field>
          ) : (
            <Field>
              <FieldLabel htmlFor={`${tier}-model`}>Model</FieldLabel>
              <NativeSelect
                id={`${tier}-model`}
                value={choice.modelId ?? ''}
                onChange={(e) =>
                  onChange({ ...choice, modelId: e.target.value })
                }
                disabled={disabled}
              >
                {provider?.models
                  // A retired model is only listed while it's still chosen.
                  .filter((m) => m.status !== 'RETIRED' || m.id === model?.id)
                  .map((m) => (
                    <NativeSelectOption key={m.id} value={m.id}>
                      {m.displayName + STATUS_NOTE[m.status]}
                    </NativeSelectOption>
                  ))}
              </NativeSelect>
            </Field>
          ))}
      </div>

      {model && <Capabilities model={model} />}
      {provider?.isCustom && (
        <p className="text-sm text-muted-foreground">
          We can&apos;t tell what this model supports, so some features may fail
          with it.
        </p>
      )}
    </FieldSet>
  );
}

const STATUS_NOTE: Record<AiCatalogModel['status'], string> = {
  ACTIVE: '',
  DEPRECATED: ' (being phased out)',
  RETIRED: ' (no longer available)',
};

function Capabilities({ model }: { model: AiCatalogModel }) {
  const supported = [
    model.supportsVision && 'Reads images',
    model.supportsTools && 'Uses tools',
    model.supportsStructuredOutput && 'Structured output',
    `${formatTokens(model.contextWindow)} token context`,
  ].filter((text): text is string => !!text);

  return (
    <ul aria-label="What it supports" className="flex flex-wrap gap-1.5">
      {supported.map((text) => (
        <li key={text}>
          <Badge variant="outline">{text}</Badge>
        </li>
      ))}
    </ul>
  );
}

function formatTokens(tokens: number): string {
  return new Intl.NumberFormat('en-US', {
    notation: 'compact',
    maximumFractionDigits: 2,
  }).format(tokens);
}
