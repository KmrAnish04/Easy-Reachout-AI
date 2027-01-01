import { useEffect, useRef, useState, type FormEvent } from 'react';
import type { z } from 'zod';
import { useLeaveWarning } from '@/hooks/use-leave-warning';
import { getErrorMessage } from '@/lib/api-error';

/** What the inputs hold, by field: '' is anything not filled in. */
export type FormValues = Record<string, string | boolean | string[]>;
export type FormErrors = Record<string, string>;

interface ProfileFormOptions<V extends FormValues> {
  initial: V;
  /** Finds mistakes, by field. */
  check: (values: V) => FormErrors;
  /** `changed` names the fields that differ from what was last saved. */
  save: (values: V, changed: Set<string>) => Promise<void>;
  /** For unsaved changes kept outside the values. */
  hasOtherChanges?: boolean;
}

/** The errors of a schema, by the field they belong to. */
export function findErrors(schema: z.ZodTypeAny, input: unknown): FormErrors {
  const errors: FormErrors = {};
  for (const { path, message } of schema.safeParse(input).error?.issues ?? []) {
    errors[String(path[0])] ??= message;
  }
  return errors;
}

export function useProfileForm<V extends FormValues>({
  initial,
  check,
  save,
  hasOtherChanges = false,
}: ProfileFormOptions<V>) {
  const formRef = useRef<HTMLFormElement>(null);
  const [saved, setSaved] = useState(initial);
  const [values, setValues] = useState(initial);
  const [errors, setErrors] = useState<FormErrors>({});
  const [saveError, setSaveError] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const isMounted = useRef(false);
  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  const changed = new Set(
    Object.keys(values).filter(
      (name) => JSON.stringify(values[name]) !== JSON.stringify(saved[name]),
    ),
  );
  useLeaveWarning(!isSaved && (changed.size > 0 || hasOtherChanges));

  const change = (changes: FormValues) => {
    setIsSaved(false);
    setValues((latest) => ({ ...latest, ...changes }));
    setErrors((latest) =>
      Object.fromEntries(
        Object.entries(latest).filter(([name]) => !(name in changes)),
      ),
    );
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSaving) return;
    setSaveError('');

    const found = check(values);
    // A half-typed date reads as empty, so it would be lost without a word.
    for (const date of e.currentTarget.querySelectorAll<HTMLInputElement>(
      'input[type="date"]',
    )) {
      if (date.validity.badInput) found[date.name] = 'Enter the full date';
    }
    setErrors(found);
    if (Object.keys(found).length) {
      // Wait for the fields to be marked, then go to the first one.
      setTimeout(() =>
        formRef.current
          ?.querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus(),
      );
      return;
    }

    setIsSaving(true);
    try {
      await save(values, changed);
      if (!isMounted.current) return;
      setSaved(values);
      setIsSaved(true);
    } catch (err) {
      setSaveError(getErrorMessage(err));
    }
    setIsSaving(false);
  };

  return {
    formRef,
    values,
    errors,
    saveError,
    isSaving,
    isSaved,
    /** Whether the user is still on the page that the form is on. */
    isMounted,
    change,
    touch: () => setIsSaved(false),
    submit,
  };
}

export type ProfileForm = ReturnType<typeof useProfileForm<FormValues>>;
