'use client';

import type { z } from 'zod';
import {
  createProfileEntrySchemas,
  type ProfileListSection,
} from '@easy-reachout-ai/shared';
import { addProfileEntry, updateProfileEntry } from '@/lib/profile-api';
import {
  EntryFields,
  toEntryInput,
  toFormValues,
  withEmptyErrors,
  type FieldInfo,
} from './entry-fields';
import type { EntryFormProps } from './entry-list';
import { FormShell } from './form-shell';
import { findErrors, useProfileForm } from './use-profile-form';

/** Adds an entry, or sends only what changed in one. */
export async function saveEntry(
  section: ProfileListSection,
  id: string | undefined,
  input: Record<string, unknown>,
  changed: Set<string>,
): Promise<string> {
  if (!id) return (await addProfileEntry(section, input)).id;
  const changes = Object.entries(input).filter(([name]) => changed.has(name));
  // What someone changed in another tab since stays as it is.
  if (changes.length) {
    await updateProfileEntry(section, id, Object.fromEntries(changes));
  }
  return id;
}

/** For an entry that is only fields, with no links to other entries. */
export function SimpleEntryForm({
  section,
  fields,
  addLabel,
  entry,
  onSaved,
  onCancel,
}: EntryFormProps<{ id: string }> & {
  section: ProfileListSection;
  fields: FieldInfo[];
  addLabel: string;
}) {
  const schema: z.ZodTypeAny = createProfileEntrySchemas[section];
  const form = useProfileForm({
    initial: toFormValues(fields, entry),
    check: (values) =>
      withEmptyErrors(
        fields,
        values,
        findErrors(schema, toEntryInput(fields, values)),
      ),
    save: async (values, changed) => {
      await saveEntry(
        section,
        entry?.id,
        toEntryInput(fields, values),
        changed,
      );
      await onSaved();
    },
  });

  return (
    <FormShell
      form={form}
      label={entry ? 'Edit' : addLabel}
      saveLabel={entry ? 'Save' : 'Add'}
      onCancel={onCancel}
    >
      <EntryFields
        fields={fields}
        values={form.values}
        errors={form.errors}
        onChange={form.change}
        hasFocus
      />
    </FormShell>
  );
}
