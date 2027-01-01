'use client';

import {
  updateProfileFactSchemas,
  type ProfileContent,
} from '@easy-reachout-ai/shared';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { updateProfileFacts } from '@/lib/profile-api';
import { describeYears, joinParts } from '@/lib/profile-display';
import {
  EntryFields,
  toEntryInput,
  toFormValues,
  type FieldInfo,
} from './entry-fields';
import { FormShell } from './form-shell';
import { LoadState } from './load-state';
import { findErrors, useProfileForm } from './use-profile-form';
import { useSections } from './use-sections';

const FIELDS: FieldInfo[] = [
  { name: 'headline', label: 'Headline', isWide: true },
  { name: 'summary', label: 'Summary', kind: 'textarea', isWide: true },
];

export function SummaryPanel() {
  const { data, error, reload, refresh } = useSections('summary');
  if (!data) return <LoadState error={error} onRetry={reload} />;
  return (
    <>
      <SummaryForm summary={data.summary} refresh={refresh} />
      <CalculatedCard summary={data.summary} />
    </>
  );
}

interface SummaryProps {
  summary: ProfileContent['summary'];
}

function SummaryForm({
  summary,
  refresh,
}: SummaryProps & { refresh: () => Promise<void> }) {
  const form = useProfileForm({
    initial: toFormValues(FIELDS, summary),
    check: (values) =>
      findErrors(
        updateProfileFactSchemas.summary,
        toEntryInput(FIELDS, values),
      ),
    save: async (values, changed) => {
      const changes = Object.entries(values).filter(([name]) =>
        changed.has(name),
      );
      if (!changes.length) return;
      await updateProfileFacts('summary', Object.fromEntries(changes));
      await refresh();
    },
  });

  return (
    <Card>
      <CardContent>
        <FormShell
          form={form}
          label="Summary"
          saveLabel="Save changes"
          showsSaved
        >
          <EntryFields
            fields={FIELDS}
            values={form.values}
            errors={form.errors}
            onChange={form.change}
          />
        </FormShell>
      </CardContent>
    </Card>
  );
}

function CalculatedCard({ summary }: SummaryProps) {
  const { years, internshipYears, currentJobs, jobsMissingDates } = summary;
  const facts = [
    ['Experience', years === null ? 'Not known yet' : describeYears(years)],
    ['Internships', internshipYears ? describeYears(internshipYears) : 'None'],
    [
      'Current job',
      joinParts(
        currentJobs.map(({ title, company }) => `${title}, ${company}`),
        '; ',
      ) || 'None',
    ],
  ];
  return (
    <Card role="region" aria-label="Worked out from your jobs">
      <CardHeader>
        <CardTitle>
          <h2>Worked out from your jobs</h2>
        </CardTitle>
        <CardDescription>
          Change your jobs to change these.
          {jobsMissingDates.length > 0 &&
            ' The years are too low, because a job has a date missing.'}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <dl className="grid gap-4 sm:grid-cols-3">
          {facts.map(([name, value]) => (
            <div key={name} className="min-w-0 wrap-anywhere">
              <dt className="text-muted-foreground">{name}</dt>
              <dd className="font-medium">{value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}
