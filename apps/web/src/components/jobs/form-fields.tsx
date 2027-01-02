'use client';

import type { ComponentProps, ReactNode } from 'react';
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
import { Textarea } from '@/components/ui/textarea';

interface CommonProps {
  /** The field's path in the form, such as `people.0.email`. */
  name: string;
  label: string;
  value: string;
  className?: string;
}

interface TextProps extends CommonProps {
  onChange: (value: string) => void;
  error?: string;
  description?: ReactNode;
}

export const fieldId = (name: string) => `job-${name.replaceAll('.', '-')}`;

export function TextField({
  name,
  label,
  className,
  onChange,
  error,
  description,
  ...props
}: TextProps &
  Omit<ComponentProps<'input'>, 'name' | 'value' | 'onChange' | 'className'>) {
  return (
    <Field invalid={!!error} className={className}>
      <FieldLabel htmlFor={fieldId(name)}>{label}</FieldLabel>
      <Input
        id={fieldId(name)}
        name={name}
        onChange={(e) => onChange(e.target.value)}
        {...props}
      />
      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError>{error}</FieldError>
    </Field>
  );
}

export function DateField(
  props: Omit<ComponentProps<typeof TextField>, 'type'>,
) {
  // Without a limit, browsers accept a six-digit year.
  return <TextField type="date" min="1900-01-01" max="2199-12-31" {...props} />;
}

export function TextareaField({
  name,
  label,
  className,
  value,
  onChange,
  error,
  description,
}: TextProps) {
  return (
    <Field invalid={!!error} className={className}>
      <FieldLabel htmlFor={fieldId(name)}>{label}</FieldLabel>
      <Textarea
        id={fieldId(name)}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        // It grows with the text; a long description scrolls instead.
        className="max-h-96 min-h-28"
      />
      {description && <FieldDescription>{description}</FieldDescription>}
      <FieldError>{error}</FieldError>
    </Field>
  );
}

export function SelectField<T extends string>({
  name,
  label,
  className,
  value,
  options,
  onChange,
  emptyLabel,
  autoFocus,
  error,
}: CommonProps & {
  value: T;
  options: Partial<Record<T, string>>;
  onChange: (value: T) => void;
  /** Adds a choice for '' with this text. */
  emptyLabel?: string;
  autoFocus?: boolean;
  error?: string;
}) {
  return (
    <Field invalid={!!error} className={className}>
      <FieldLabel htmlFor={fieldId(name)}>{label}</FieldLabel>
      <NativeSelect
        id={fieldId(name)}
        name={name}
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        autoFocus={autoFocus}
        aria-invalid={!!error || undefined}
      >
        {emptyLabel && (
          <NativeSelectOption value="">{emptyLabel}</NativeSelectOption>
        )}
        {(Object.entries(options) as [T, string][]).map(([option, text]) => (
          <NativeSelectOption key={option} value={option}>
            {text}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      <FieldError>{error}</FieldError>
    </Field>
  );
}
