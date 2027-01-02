import {
  DateField,
  SelectField,
  TextareaField,
  TextField,
} from '@/components/jobs/form-fields';
import { SkillsField } from '@/components/jobs/skills-field';
import { FieldGroup } from '@/components/ui/field';
import { AnswerField, ChoicesField } from './choice-fields';
import type { FormErrors, FormValues } from './use-profile-form';

export interface FieldInfo {
  name: string;
  label: string;
  kind?:
    | 'text'
    | 'url'
    | 'email'
    | 'tel'
    | 'number'
    /** Money. It can have commas, as in 22,00,000. */
    | 'amount'
    | 'date'
    | 'textarea'
    | 'select'
    /** Yes, no or not answered. */
    | 'yesNo'
    /** Any number of `options`. */
    | 'choices'
    /** Any number of short texts. */
    | 'list';
  /** For a select or choices. */
  options?: Record<string, string>;
  required?: boolean;
  /** What to say when it's empty, if the schema's words don't fit. */
  emptyError?: string;
  description?: string;
  placeholder?: string;
  /** Takes the whole row on a wide screen. */
  isWide?: boolean;
  /** For a list whose items can have a comma, such as "Acme, Inc." */
  allowsCommas?: boolean;
  /** Hidden, and emptied, when this says no. */
  isShown?: (values: FormValues) => boolean;
}

const isArrayField = ({ kind }: FieldInfo) =>
  kind === 'choices' || kind === 'list';

/** Facts or an entry as the inputs show them. Without any, all are empty. */
export function toFormValues(fields: FieldInfo[], entry?: object): FormValues {
  const saved = (entry ?? {}) as Record<
    string,
    string | number | boolean | string[] | null
  >;
  return Object.fromEntries(
    fields.map((field): [string, FormValues[string]] => {
      const { name, kind, options, required } = field;
      const value = saved[name];
      if (isArrayField(field)) return [name, Array.isArray(value) ? value : []];
      // A required choice starts with its first option.
      const empty =
        kind === 'select' && required ? Object.keys(options ?? {})[0] : '';
      return [name, value?.toString() ?? empty];
    }),
  );
}

// 2200000, 2,200,000 or 22,00,000. Not 2,50, which may mean 2.50.
const GROUPED_AMOUNT = /^\d{1,3}(,\d{2,3})*,\d{3}(\.\d+)?$/;

function toInputValue(
  { kind }: FieldInfo,
  value: FormValues[string],
): FormValues[string] | number {
  if (typeof value !== 'string' || !value.trim()) return value;
  const text = value.trim();
  // NaN makes the schema ask for a number.
  if (kind === 'number') return Number(text);
  if (kind === 'amount') {
    return Number(GROUPED_AMOUNT.test(text) ? text.replaceAll(',', '') : text);
  }
  if (kind === 'yesNo') return text === 'true';
  return value;
}

/** What the schemas expect. They turn '' into null themselves. */
export function toEntryInput(
  fields: FieldInfo[],
  values: FormValues,
): Record<string, unknown> {
  return Object.fromEntries(
    fields.map((field) => [
      field.name,
      toInputValue(field, values[field.name]),
    ]),
  );
}

/** Adds what the schema can't say well. */
export function withEmptyErrors(
  fields: FieldInfo[],
  values: FormValues,
  errors: FormErrors,
): FormErrors {
  const result = { ...errors };
  for (const { name, emptyError } of fields) {
    if (emptyError && !values[name]) result[name] = emptyError;
  }
  return result;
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
  const change = (changes: FormValues) => {
    const next = { ...values, ...changes };
    const hidden = fields.filter(
      ({ name, isShown }) => isShown && !isShown(next) && next[name],
    );
    onChange({
      ...changes,
      ...Object.fromEntries(hidden.map(({ name }) => [name, ''])),
    });
  };

  return (
    <FieldGroup className="grid items-start gap-5 sm:grid-cols-2">
      {fields.map((field, index) => {
        const { name, label, kind = 'text', isWide, options = {} } = field;
        if (field.isShown && !field.isShown(values)) return null;
        const list = values[name] as string[];
        const changeList = (items: string[]) => change({ [name]: items });
        const common = {
          name,
          label,
          value: String(values[name] ?? ''),
          onChange: (value: string) => change({ [name]: value }),
          error: errors[name],
          className: isWide ? 'sm:col-span-2' : undefined,
        };
        const autoFocus = hasFocus && index === 0;
        switch (kind) {
          case 'yesNo':
            return (
              <AnswerField
                key={name}
                label={label}
                value={common.value}
                onChange={common.onChange}
                className={common.className}
              />
            );
          case 'choices':
            return (
              <ChoicesField
                key={name}
                label={label}
                options={options}
                values={list}
                onChange={changeList}
                error={common.error}
                className={common.className}
              />
            );
          case 'list':
            return (
              <SkillsField
                key={name}
                name={name}
                label={label}
                description={field.description}
                isPlainWords={!field.allowsCommas}
                skills={list}
                onChange={changeList}
                error={common.error}
              />
            );
          case 'select':
            return (
              <SelectField
                key={name}
                {...common}
                options={options}
                emptyLabel={field.required ? undefined : 'Not set'}
                autoFocus={autoFocus}
              />
            );
          case 'textarea':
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
        const isNumber = kind === 'number' || kind === 'amount';
        return (
          <TextField
            key={name}
            {...text}
            type={isNumber ? 'text' : kind}
            inputMode={isNumber ? 'decimal' : undefined}
            required={field.required}
            placeholder={field.placeholder}
            autoFocus={autoFocus}
          />
        );
      })}
    </FieldGroup>
  );
}
