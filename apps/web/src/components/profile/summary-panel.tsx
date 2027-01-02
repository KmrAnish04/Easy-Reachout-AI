'use client';

import type { ProfileContent } from '@easy-reachout-ai/shared';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { describeYears, joinParts } from '@/lib/profile-display';
import { EntryFields, type FieldInfo } from './entry-fields';
import { FactsCard, useFactsForm } from './facts-form';
import { LoadState } from './load-state';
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
  const form = useFactsForm('summary', FIELDS, summary, refresh);
  return (
    <FactsCard form={form} label="Summary">
      <EntryFields
        fields={FIELDS}
        values={form.values}
        errors={form.errors}
        onChange={form.change}
      />
    </FactsCard>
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
