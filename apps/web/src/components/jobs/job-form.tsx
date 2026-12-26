'use client';

import { FormEvent, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CircleCheckIcon } from 'lucide-react';
import { jobFormSchema, type JobResponse } from '@easy-reachout-ai/shared';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button, buttonVariants } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { FieldGroup } from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import { getErrorMessage } from '@/lib/api-error';
import {
  JOB_SOURCE_DISPLAY,
  JOB_STATUS_DISPLAY,
  JOB_TYPE_LABELS,
  labelsOf,
  WORK_MODE_LABELS,
} from '@/lib/job-display';
import { detectJobSource } from '@/lib/job-source';
import { createJob, updateJob } from '@/lib/jobs-api';
import { getToday } from '@/lib/today';
import {
  DateField,
  SelectField,
  TextareaField,
  TextField,
} from './form-fields';
import {
  toFormValues,
  toJobInput,
  type JobFormErrors,
  type JobFormValues,
} from './job-form-values';
import { ApplyMethodsCard, PeopleCard } from './row-cards';
import { SkillsField } from './skills-field';

const SOURCE_LABELS = labelsOf(JOB_SOURCE_DISPLAY);
const STATUS_LABELS = labelsOf(JOB_STATUS_DISPLAY);

/** The fields whose value and input are both plain text. */
type TextName = {
  [K in keyof JobFormValues]: string extends JobFormValues[K] ? K : never;
}[keyof JobFormValues];

interface JobFormProps {
  /** The job to edit. Without it, the form adds a new one. */
  job?: JobResponse;
  /** Shown at the top until something changes, such as "Job added". */
  initialNotice?: string;
}

export function JobForm({ job, initialNotice = '' }: JobFormProps) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [saved, setSaved] = useState(() => toFormValues(job));
  const [values, setValues] = useState(saved);
  const [errors, setErrors] = useState<JobFormErrors>({});
  const [saveError, setSaveError] = useState('');
  const [notice, setNotice] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const isDirty = JSON.stringify(values) !== JSON.stringify(saved);

  // Covers closing or reloading the tab, and being sent to log in again when
  // the session ends during a save.
  useEffect(() => {
    if (!isDirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [isDirty]);

  /** Changes some values, and drops the errors at or under `path`. */
  const change = (changes: Partial<JobFormValues>, path: string) => {
    setValues((latest) => ({ ...latest, ...changes }));
    setErrors((latest) =>
      Object.fromEntries(
        Object.entries(latest).filter(
          ([key]) => key !== path && !key.startsWith(`${path}.`),
        ),
      ),
    );
  };

  const text = (name: TextName) => ({
    name,
    value: values[name],
    onChange: (value: string) => change({ [name]: value }, name),
    error: errors[name],
  });

  const changePostUrl = (postUrl: string) => {
    // Keep a source the user picked, but update one that came from the link.
    const isDetected =
      !values.source || values.source === detectJobSource(values.postUrl);
    change(
      {
        postUrl,
        ...(isDetected && { source: detectJobSource(postUrl) ?? '' }),
      },
      'postUrl',
    );
  };

  const showErrors = (found: JobFormErrors) => {
    setErrors(found);
    // Wait for the fields to be marked, then go to the first one.
    setTimeout(() =>
      formRef.current
        ?.querySelector<HTMLElement>('[aria-invalid="true"]')
        ?.focus(),
    );
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (isSaving) return;
    setSaveError('');

    const input = jobFormSchema.safeParse(toJobInput(values));
    const found: JobFormErrors = {};
    for (const { path, message } of input.error?.issues ?? []) {
      // A skill has no field of its own.
      const name = path[0] === 'skills' ? 'skills' : path.join('.');
      found[name] ??= message;
    }
    // A half-typed date reads as empty, so it would be lost without a word.
    for (const date of e.currentTarget.querySelectorAll<HTMLInputElement>(
      'input[type="date"]',
    )) {
      if (date.validity.badInput) found[date.name] = 'Enter the full date';
    }
    if (!input.success || Object.keys(found).length) {
      showErrors(found);
      return;
    }
    setErrors({});

    setIsSaving(true);
    try {
      const body = { ...input.data, today: getToday() };
      if (!job) {
        const added = await createJob(body);
        setSaved(values); // Nothing left to lose, so leaving needs no warning.
        router.replace(`/jobs/${added.id}/edit?added=1`);
        return; // Still saving, so a second click can't add it twice.
      }
      // The API may have filled in the applied date and a follow-up.
      const updated = toFormValues(await updateJob(job.id, body));
      setSaved(updated);
      setValues(updated);
      setNotice('Changes saved');
    } catch (err) {
      setSaveError(getErrorMessage(err));
    }
    setIsSaving(false);
  };

  return (
    <form
      ref={formRef}
      aria-label={job ? 'Edit job' : 'Add job'}
      noValidate
      // Browsers would offer the user's own name and email for other people.
      autoComplete="off"
      onSubmit={(e) => void handleSubmit(e)}
    >
      <fieldset disabled={isSaving} className="flex min-w-0 flex-col gap-4">
        {initialNotice && !notice && !isDirty && (
          <Alert role="status">
            <CircleCheckIcon />
            <AlertDescription>{initialNotice}</AlertDescription>
          </Alert>
        )}
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Job</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup className="grid sm:grid-cols-2">
              <TextField
                {...text('title')}
                label="Job title"
                required
                className="sm:col-span-2"
              />
              <TextField
                {...text('postUrl')}
                label="Link to the post"
                type="url"
                placeholder="https://"
                onChange={changePostUrl}
              />
              <SelectField
                name="source"
                label="Source"
                emptyLabel="Not set"
                value={values.source}
                options={SOURCE_LABELS}
                onChange={(source) => change({ source }, 'source')}
              />
              <TextField {...text('company')} label="Company" />
              <TextField {...text('location')} label="Location" />
              <SelectField
                name="workMode"
                label="Work mode"
                emptyLabel="Not set"
                value={values.workMode}
                options={WORK_MODE_LABELS}
                onChange={(workMode) => change({ workMode }, 'workMode')}
              />
              <SelectField
                name="jobType"
                label="Job type"
                emptyLabel="Not set"
                value={values.jobType}
                options={JOB_TYPE_LABELS}
                onChange={(jobType) => change({ jobType }, 'jobType')}
              />
              <TextField
                {...text('experienceMin')}
                label="Experience from (years)"
                inputMode="numeric"
              />
              <TextField
                {...text('experienceMax')}
                label="Experience to (years)"
                inputMode="numeric"
              />
              <TextField
                {...text('salary')}
                label="Salary"
                placeholder="12–18 LPA"
              />
              <DateField {...text('deadline')} label="Deadline" />
              <SkillsField
                skills={values.skills}
                onChange={(skills) => change({ skills }, 'skills')}
                error={errors.skills}
              />
              <TextareaField
                {...text('description')}
                label="Description"
                className="sm:col-span-2"
              />
            </FieldGroup>
          </CardContent>
        </Card>

        <ApplyMethodsCard
          rows={values.applyMethods}
          errors={errors}
          onChange={(applyMethods, path = 'applyMethods') =>
            change({ applyMethods }, path)
          }
        />

        <PeopleCard
          rows={values.people}
          errors={errors}
          onChange={(people, path = 'people') => change({ people }, path)}
        />

        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Tracking</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <FieldGroup className="grid sm:grid-cols-2">
              <SelectField
                name="status"
                label="Status"
                value={values.status}
                options={STATUS_LABELS}
                onChange={(status) => change({ status }, 'status')}
              />
              <DateField
                {...text('appliedDate')}
                label="Applied date"
                description={
                  values.status === 'APPLIED' &&
                  saved.status !== 'APPLIED' &&
                  'If empty, this becomes today. With no next step, you also get "Follow up" in 5 days.'
                }
              />
              <TextField
                {...text('nextStep')}
                label="Next step"
                placeholder="Follow up with Priya"
              />
              <DateField {...text('nextStepDate')} label="Next step date" />
              <TextareaField
                {...text('notes')}
                label="Notes"
                className="sm:col-span-2"
              />
            </FieldGroup>
          </CardContent>
        </Card>

        {saveError && (
          <Alert variant="destructive">
            <AlertDescription>{saveError}</AlertDescription>
          </Alert>
        )}
        {notice && !isDirty && !saveError && !isSaving && (
          <Alert role="status">
            <CircleCheckIcon />
            <AlertDescription>{notice}</AlertDescription>
          </Alert>
        )}

        <div className="flex gap-2">
          <Button type="submit" disabled={isSaving}>
            {isSaving && <Spinner data-icon="inline-start" />}
            {isSaving ? 'Saving...' : job ? 'Save changes' : 'Add job'}
          </Button>
          <Link href="/jobs" className={buttonVariants({ variant: 'outline' })}>
            {job ? 'Back to jobs' : 'Cancel'}
          </Link>
        </div>
      </fieldset>
    </form>
  );
}
