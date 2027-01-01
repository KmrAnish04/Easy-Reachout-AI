'use client';

import {
  createProfileEntrySchemas,
  type ProfileContent,
  type ProfileSkill,
} from '@easy-reachout-ai/shared';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Field,
  FieldDescription,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field';
import {
  countOf,
  DAY_MS,
  describePeriod,
  describeYears,
  formatMonth,
  joinParts,
  SKILL_CATEGORY_LABELS,
  SKILL_LEVEL_LABELS,
} from '@/lib/profile-display';
import { getToday } from '@/lib/today';
import {
  EntryFields,
  toEntryInput,
  toFormValues,
  type FieldInfo,
} from './entry-fields';
import { EntryList, type EntryFormProps } from './entry-list';
import { EntryText } from './entry-text';
import { FormShell } from './form-shell';
import { LoadState } from './load-state';
import { saveEntry } from './simple-entry-form';
import {
  findErrors,
  useProfileForm,
  type FormValues,
} from './use-profile-form';
import { useSections } from './use-sections';

type Work = Pick<ProfileContent, 'experience' | 'projects'>;

export function SkillsPanel() {
  const { data, error, reload, refresh } = useSections(
    'skills',
    'experience',
    'projects',
  );
  if (!data) return <LoadState error={error} onRetry={reload} />;
  return (
    <EntryList
      section="skills"
      title="Your skills"
      description="Overlapping jobs count once. Internships are counted apart."
      addLabel="Add skill"
      empty={{
        title: 'No skills yet',
        description: 'Add one here, or while you add a job or project.',
      }}
      entries={data.skills}
      error={error}
      refresh={refresh}
      nameOf={({ name }) => name}
      deleteNote="It is also taken off the jobs and projects that use it."
      renderEntry={(skill) => <SkillEntry skill={skill} work={data} />}
      renderForm={(props) => <SkillForm work={data} {...props} />}
    />
  );
}

function SkillEntry({ skill, work }: { skill: ProfileSkill; work: Work }) {
  const { name, level, category, lastUsed, experienceIds, projectIds } = skill;
  const jobs = work.experience.filter(({ id }) => experienceIds.includes(id));
  const internships = jobs.filter(({ jobType }) => jobType === 'INTERNSHIP');
  const used = joinParts([
    jobs.length > internships.length &&
      countOf(jobs.length - internships.length, 'job'),
    internships.length > 0 && countOf(internships.length, 'internship'),
    projectIds.length > 0 && countOf(projectIds.length, 'project'),
  ]);
  return (
    <div className="flex flex-wrap items-start gap-x-3 gap-y-1">
      <div className="min-w-0 flex-[1_1_12rem]">
        <EntryText
          title={name}
          badges={!used && <Badge variant="warning">No proof yet</Badge>}
          lines={[
            joinParts([
              level && SKILL_LEVEL_LABELS[level],
              category && SKILL_CATEGORY_LABELS[category],
            ]),
            used && joinParts([used, describeLastUsed(lastUsed)], '. '),
          ]}
        />
      </div>
      <div className="w-40">
        <p
          className={
            skill.years === null ? 'text-muted-foreground' : 'font-medium'
          }
        >
          {skill.years === null
            ? 'Years not known'
            : describeYears(skill.years)}
        </p>
        <p className="text-muted-foreground">{describeSource(skill)}</p>
      </div>
    </div>
  );
}

const describeLastUsed = (day: string | null) => {
  if (!day) return '';
  // The API gives today, in its own time zone, for a skill still in use.
  const yesterday = getToday(new Date(Date.now() - DAY_MS));
  return day >= yesterday ? 'Using it now' : `Last used ${formatMonth(day)}`;
};

function describeSource(skill: ProfileSkill): string {
  if (skill.yearsOverride !== null) return 'Set by you';
  if (!skill.experienceIds.length) return 'No job linked';
  if (skill.jobsMissingDates.length) return 'A job has a date missing';
  if (skill.internshipYears) {
    return skill.years
      ? `And ${skill.internshipYears} in internships`
      : `${skill.internshipYears} in internships`;
  }
  return 'From your jobs';
}

const fieldsFor = (skill?: ProfileSkill): FieldInfo[] => [
  { name: 'name', label: 'Skill', required: true },
  {
    name: 'level',
    label: 'Level',
    kind: 'select',
    options: SKILL_LEVEL_LABELS,
  },
  {
    name: 'category',
    label: 'Category',
    kind: 'select',
    options: SKILL_CATEGORY_LABELS,
  },
  {
    name: 'yearsOverride',
    label: 'Years',
    kind: 'number',
    description:
      skill && skill.yearsOverride === null && skill.years !== null
        ? `Your jobs add up to ${describeYears(skill.years)}. Type a number only if that's wrong.`
        : 'Leave empty to work it out from the jobs below.',
  },
];

function SkillForm({
  work,
  entry,
  onSaved,
  onCancel,
}: EntryFormProps<ProfileSkill> & { work: Work }) {
  const fields = fieldsFor(entry);
  const toInput = (values: ReturnType<typeof toFormValues>) => ({
    ...toEntryInput(fields, values),
    experienceIds: values.experienceIds,
    projectIds: values.projectIds,
  });
  const form = useProfileForm({
    initial: {
      ...toFormValues(fields, entry),
      experienceIds: entry?.experienceIds ?? [],
      projectIds: entry?.projectIds ?? [],
    },
    check: (values) =>
      findErrors(createProfileEntrySchemas.skills, toInput(values)),
    save: async (values, changed) => {
      await saveEntry('skills', entry?.id, toInput(values), changed);
      await onSaved();
    },
  });
  const { errors, change } = form;
  const values: FormValues = form.values;

  const choices = [
    ...work.experience.map((job) => ({
      list: 'experienceIds',
      id: job.id,
      label: `${job.title}, ${job.company}`,
      hint: joinParts([
        job.jobType === 'INTERNSHIP' && 'Internship',
        describePeriod(job),
      ]),
    })),
    ...work.projects.map((project) => ({
      list: 'projectIds',
      id: project.id,
      label: project.name,
      hint: joinParts(['Project', describePeriod(project)]),
    })),
  ];

  return (
    <FormShell
      form={form}
      label={entry ? `Edit ${entry.name}` : 'Add skill'}
      saveLabel={entry ? 'Save' : 'Add'}
      onCancel={onCancel}
    >
      <EntryFields
        fields={fields}
        values={values}
        errors={errors}
        onChange={change}
        hasFocus
      />
      <FieldSet className="gap-3">
        <FieldLegend variant="label">Where did you use it?</FieldLegend>
        {choices.length > 0 && (
          <FieldGroup
            data-slot="checkbox-group"
            className="gap-0! divide-y rounded-xl border"
          >
            {choices.map(({ list, id, label, hint }) => {
              const ids = values[list] as string[];
              return (
                <Field key={id} orientation="horizontal" className="p-3">
                  <Checkbox
                    id={`used-${id}`}
                    checked={ids.includes(id)}
                    onCheckedChange={(isChecked) =>
                      change({
                        [list]: isChecked
                          ? [...ids, id]
                          : ids.filter((other) => other !== id),
                      })
                    }
                  />
                  <FieldLabel
                    htmlFor={`used-${id}`}
                    className="min-w-0 flex-col items-start gap-0 font-normal wrap-anywhere"
                  >
                    {label}
                    <span className="text-muted-foreground">{hint}</span>
                  </FieldLabel>
                </Field>
              );
            })}
          </FieldGroup>
        )}
        <FieldDescription>
          {choices.length
            ? 'This is the proof. Resumes only mention skills that have some.'
            : 'Add a job or project first, then link it here as proof.'}
        </FieldDescription>
      </FieldSet>
    </FormShell>
  );
}
