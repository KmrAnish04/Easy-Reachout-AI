'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import type { z } from 'zod';
import {
  createProfileEntrySchemas,
  highlightSchema,
  profileEntryFields,
  type ProfileEntry,
  type SectionWithHighlights,
} from '@easy-reachout-ai/shared';
import { SkillsField } from '@/components/jobs/skills-field';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldLabel } from '@/components/ui/field';
import { JOB_TYPE_LABELS, WORK_MODE_LABELS } from '@/lib/job-display';
import { addProfileEntry, listProfileEntries } from '@/lib/profile-api';
import {
  EntryFields,
  toEntryInput,
  toFormValues,
  type FieldInfo,
} from './entry-fields';
import { FormShell } from './form-shell';
import {
  highlightError,
  HighlightsCard,
  newHighlight,
} from './highlights-card';
import { LoadState } from './load-state';
import { useOverview } from './overview-context';
import { saveHighlights } from './save-highlights';
import { saveEntry } from './simple-entry-form';
import { findErrors, useProfileForm } from './use-profile-form';
import { useSections } from './use-sections';

const DATES: FieldInfo[] = [
  { name: 'startDate', label: 'Start date', kind: 'date' },
  { name: 'endDate', label: 'End date', kind: 'date' },
];

/** What a job's form and a project's form don't share. */
const KINDS: Record<
  SectionWithHighlights,
  {
    title: string;
    currentLabel: string;
    before: FieldInfo[];
    after: FieldInfo[];
    skillsNote: string;
  }
> = {
  experience: {
    title: 'Job',
    currentLabel: 'I work here now',
    before: [
      { name: 'title', label: 'Job title', required: true },
      { name: 'company', label: 'Company', required: true },
      {
        name: 'jobType',
        label: 'Job type',
        kind: 'select',
        options: JOB_TYPE_LABELS,
      },
      {
        name: 'workMode',
        label: 'Work mode',
        kind: 'select',
        options: WORK_MODE_LABELS,
      },
      { name: 'location', label: 'Location', isWide: true },
      ...DATES,
    ],
    after: [
      {
        name: 'description',
        label: 'Description',
        kind: 'textarea',
        isWide: true,
      },
      {
        name: 'reasonForLeaving',
        label: 'Reason for leaving',
        isWide: true,
        description: 'Some forms ask this.',
      },
    ],
    skillsNote:
      'This is what gives each skill its years. A new one is added to your skills too.',
  },
  projects: {
    title: 'Project',
    currentLabel: 'I still work on it',
    before: [
      { name: 'name', label: 'Name', required: true },
      { name: 'role', label: 'Your role' },
      ...DATES,
    ],
    after: [
      {
        name: 'description',
        label: 'Description',
        kind: 'textarea',
        isWide: true,
      },
    ],
    skillsNote: 'A new one is added to your skills too.',
  },
};

interface WorkEditorProps {
  section: SectionWithHighlights;
  /** Without it, a new entry is added. */
  id?: string;
}

/** Adds or edits a job or project, with its skills and highlights. */
export function WorkEditor({ section, id }: WorkEditorProps) {
  const { data, error, reload } = useSections<SectionWithHighlights | 'skills'>(
    section,
    'skills',
  );
  if (!data) return <LoadState error={error} onRetry={reload} />;

  const entries: ProfileEntry[SectionWithHighlights][] = data[section];
  const entry = entries.find((saved) => saved.id === id);
  if (id && !entry) {
    return (
      <LoadState
        error={`This ${KINDS[section].title.toLowerCase()} is not in your profile.`}
        onRetry={reload}
      />
    );
  }
  return (
    <WorkForm
      section={section}
      entry={entry}
      skillNames={data.skills
        .filter((skill) => entry?.skillIds.includes(skill.id))
        .map(({ name }) => name)}
    />
  );
}

/**
 * The ids for these names. Names that aren't in the profile are added. The list
 * is loaded again, so a retry or another tab doesn't add one twice.
 */
async function toSkillIds(names: string[]): Promise<string[]> {
  if (!names.length) return [];
  const known = new Map(
    (await listProfileEntries('skills')).map(({ id, name }) => [
      name.toLowerCase(),
      id,
    ]),
  );
  const ids: string[] = [];
  for (const name of names) {
    ids.push(
      known.get(name.toLowerCase()) ??
        (await addProfileEntry('skills', { name })).id,
    );
  }
  return ids;
}

function WorkForm({
  section,
  entry,
  skillNames,
}: {
  section: SectionWithHighlights;
  entry?: ProfileEntry[SectionWithHighlights];
  skillNames: string[];
}) {
  const router = useRouter();
  const { reload: reloadOverview } = useOverview();
  const { title, currentLabel, before, after, skillsNote } = KINDS[section];
  const fields = [...before, ...after];
  const hasLinks = section === 'projects';

  // Kept between tries: if a later request fails, the entry already exists.
  const savedId = useRef(entry?.id);
  const savedHighlights = useRef(
    (entry?.highlights ?? []).map((highlight) => ({ ...highlight })),
  );
  const [rows, setRows] = useState(() =>
    (entry?.highlights ?? []).map(newHighlight),
  );
  const [initialRows] = useState(rows);

  const toInput = (values: ReturnType<typeof toFormValues>) => ({
    ...toEntryInput(fields, values),
    isCurrent: values.isCurrent,
    ...(hasLinks && { links: values.links }),
  });

  const form = useProfileForm({
    initial: {
      ...toFormValues(fields, entry),
      isCurrent: entry?.isCurrent ?? false,
      skills: skillNames,
      links: entry && 'links' in entry ? entry.links : [],
    },
    hasOtherChanges: rows !== initialRows,
    check: (values) => {
      const schema: z.ZodTypeAny = createProfileEntrySchemas[section];
      const errors = findErrors(schema, toInput(values));
      for (const name of values.skills) {
        const { name: error } = findErrors(
          profileEntryFields.skills.pick({ name: true }),
          { name },
        );
        if (error) errors.skills ??= error;
      }
      rows.forEach(({ text }, index) => {
        if (!text.trim()) return; // An empty one is left out.
        const { text: error } = findErrors(highlightSchema, { text });
        if (error) errors[highlightError(index)] = error;
      });
      return errors;
    },
    save: async (values, changed) => {
      const names = values.skills;
      const input: Record<string, unknown> = toInput(values);
      if (changed.has('skills')) {
        input.skillIds = await toSkillIds(names);
        changed.add('skillIds');
      }
      savedId.current = await saveEntry(
        section,
        savedId.current,
        input,
        changed,
      );
      await saveHighlights(
        section,
        savedId.current,
        savedHighlights.current,
        rows,
      );
      reloadOverview();
      if (form.isMounted.current) router.push(`/profile/${section}`);
    },
  });
  const { values, errors, change } = form;

  const fieldProps = { values, errors, onChange: change };
  return (
    <FormShell
      form={form}
      label={`${entry ? 'Edit' : 'Add'} ${title.toLowerCase()}`}
      saveLabel={entry ? 'Save changes' : `Add ${title.toLowerCase()}`}
      onCancel={() => router.push(`/profile/${section}`)}
      className="gap-4"
    >
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>{title}</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <EntryFields
            {...fieldProps}
            fields={before}
            disabled={values.isCurrent ? ['endDate'] : []}
          />
          <Field orientation="horizontal" data-touch>
            <Checkbox
              id="is-current"
              checked={values.isCurrent === true}
              onCheckedChange={(isCurrent) =>
                // A current one can't have an end date.
                change(isCurrent ? { isCurrent, endDate: '' } : { isCurrent })
              }
            />
            <FieldLabel htmlFor="is-current" className="font-normal">
              {currentLabel}
            </FieldLabel>
          </Field>
          {hasLinks && (
            <SkillsField
              name="links"
              label="Links"
              description="Press Enter after each link."
              isPlainWords={false}
              skills={values.links}
              onChange={(links) => change({ links })}
              error={errors.links}
            />
          )}
          <EntryFields {...fieldProps} fields={after} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Skills used here</h2>
          </CardTitle>
          <CardDescription>{skillsNote}</CardDescription>
        </CardHeader>
        <CardContent>
          <SkillsField
            skills={values.skills}
            onChange={(skills) => change({ skills })}
            error={errors.skills}
          />
        </CardContent>
      </Card>

      <HighlightsCard
        rows={rows}
        errors={errors}
        onChange={(next) => {
          setRows(next);
          form.touch();
        }}
      />
    </FormShell>
  );
}
