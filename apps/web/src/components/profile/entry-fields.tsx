import {
  DateField,
  SelectField,
  TextareaField,
  TextField,
} from '@/components/jobs/form-fields';
import { FieldGroup } from '@/components/ui/field';
import type { FormErrors, FormValues } from './use-profile-form';

export interface FieldInfo {
  name: string;
  label: string;
  kind?: 'text' | 'url' | 'number' | 'date' | 'textarea' | 'select';
  /** For a select. */
  options?: Record<string, string>;
  required?: boolean;
  description?: string;
  placeholder?: string;
  /** Takes the whole row on a wide screen. */
  isWide?: boolean;
}

/** An entry as its inputs show it. Without one, every field is empty. */
export function toFormValues(fields: FieldInfo[], entry?: object): FormValues {
  const saved = (entry ?? {}) as Record<string, string | number | null>;
  return Object.fromEntries(
    fields.map(({ name, kind, options, required }) => {
      // A required choice starts with its first option.
      const empty =
        kind === 'select' && required ? Object.keys(options ?? {})[0] : '';
      return [name, saved[name]?.toString() ?? empty];
    }),
  );
}

/** What the schemas expect. They turn '' into null themselves. */
export function toEntryInput(
  fields: FieldInfo[],
  values: FormValues,
): Record<string, unknown> {
  return Object.fromEntries(
    fields.map(({ name, kind }) => {
      const value = values[name];
      // NaN makes the schema ask for a number.
      return [
        name,
        kind === 'number' && typeof value === 'string' && value.trim()
          ? Number(value)
          : value,
      ];
    }),
  );
}

export function EntryFields({
  fields,
  values,
  errors,
  onChange,
  hasFocus,
  disabled = [],
}: {
  fields: FieldInfo[];
  values: FormValues;
  errors: FormErrors;
  onChange: (changes: FormValues) => void;
  /** Puts the cursor in the first field. */
  hasFocus?: boolean;
  /** Names of fields that can't be changed right now. */
  disabled?: string[];
}) {
  return (
    <FieldGroup className="grid items-start gap-5 sm:grid-cols-2">
      {fields.map((field, index) => {
        const { name, label, kind = 'text', isWide } = field;
        const common = {
          name,
          label,
          value: String(values[name] ?? ''),
          onChange: (value: string) => onChange({ [name]: value }),
          error: errors[name],
          className: isWide ? 'sm:col-span-2' : undefined,
        };
        const autoFocus = hasFocus && index === 0;
        if (kind === 'select') {
          return (
            <SelectField
              key={name}
              {...common}
              options={field.options ?? {}}
              emptyLabel={field.required ? undefined : 'Not set'}
              autoFocus={autoFocus}
            />
          );
        }
        if (kind === 'textarea') {
          return (
            <TextareaField
              key={name}
              {...common}
              description={field.description}
            />
          );
        }
        const text = {
          ...common,
          description: field.description,
          disabled: disabled.includes(name),
        };
        if (kind === 'date') return <DateField key={name} {...text} />;
        return (
          <TextField
            key={name}
            {...text}
            type={kind === 'url' ? 'url' : 'text'}
            inputMode={kind === 'number' ? 'decimal' : undefined}
            required={field.required}
            placeholder={field.placeholder}
            autoFocus={autoFocus}
          />
        );
      })}
    </FieldGroup>
  );
}
