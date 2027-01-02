'use client';

import type { ReactNode } from 'react';
import type { z } from 'zod';
import {
  updateProfileFactSchemas,
  type ProfileFacts,
} from '@easy-reachout-ai/shared';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { JOB_TYPE_LABELS, WORK_MODE_LABELS } from '@/lib/job-display';
import { COUNTRY_LABELS } from '@/lib/countries';
import { updateProfileFacts } from '@/lib/profile-api';
import { CURRENCY_LABELS, PAY_PERIOD_LABELS } from '@/lib/profile-display';
import {
  EntryFields,
  toEntryInput,
  toFormValues,
  type FieldInfo,
} from './entry-fields';
import { FormShell } from './form-shell';
import { LoadState } from './load-state';
import {
  findErrors,
  useProfileForm,
  type ProfileForm,
} from './use-profile-form';
import { useSections } from './use-sections';

/** The form of a section with single facts. It sends only what changed. */
export function useFactsForm(
  section: keyof ProfileFacts,
  fields: FieldInfo[],
  facts: object,
  refresh: () => Promise<void>,
) {
  const schema: z.ZodTypeAny = updateProfileFactSchemas[section];
  return useProfileForm({
    initial: toFormValues(fields, facts),
    check: (values) => findErrors(schema, toEntryInput(fields, values)),
    save: async (values, changed) => {
      const changes = Object.entries(toEntryInput(fields, values)).filter(
        ([name]) => changed.has(name),
      );
      if (!changes.length) return;
      await updateProfileFacts(section, Object.fromEntries(changes));
      await refresh();
    },
  });
}

/** A form that is one card, with its save button inside. */
export function FactsCard({
  form,
  label,
  children,
}: {
  form: ProfileForm;
  label: string;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardContent>
        <FormShell
          form={form}
          label={label}
          saveLabel="Save changes"
          showsSaved
        >
          {children}
        </FormShell>
      </CardContent>
    </Card>
  );
}

interface FieldBlock {
  title?: string;
  description?: string;
  fields: FieldInfo[];
}

interface FactsPage {
  label: string;
  blocks: FieldBlock[];
  /** Otherwise each block has its own card. */
  isOneCard?: boolean;
}

const PAGES = {
  contact: {
    label: 'Contact',
    blocks: [
      {
        title: 'Name',
        fields: [
          { name: 'legalFirstName', label: 'Legal first name' },
          { name: 'legalLastName', label: 'Legal last name' },
          {
            name: 'preferredName',
            label: 'Preferred name',
            description: 'If people call you something else.',
          },
        ],
      },
      {
        title: 'How to reach you',
        fields: [
          {
            name: 'applicationEmail',
            label: 'Application email',
            kind: 'email',
            description: 'Can differ from the one you sign in with.',
          },
          { name: 'phone', label: 'Phone', kind: 'tel' },
        ],
      },
      {
        title: 'Address',
        fields: [
          { name: 'street', label: 'Street', isWide: true },
          { name: 'city', label: 'City' },
          { name: 'state', label: 'State' },
          { name: 'postalCode', label: 'Postal code' },
          {
            name: 'country',
            label: 'Country',
            kind: 'select',
            options: COUNTRY_LABELS,
          },
        ],
      },
    ],
  },

  preferences: {
    label: 'Preferences',
    blocks: [
      {
        title: 'The job',
        fields: [
          {
            name: 'jobTypes',
            label: 'Job types',
            kind: 'choices',
            options: JOB_TYPE_LABELS,
            isWide: true,
          },
          {
            name: 'workModes',
            label: 'Work modes',
            kind: 'choices',
            options: WORK_MODE_LABELS,
            isWide: true,
          },
          {
            name: 'maxOfficeDays',
            label: 'Office days a week, at most',
            kind: 'number',
          },
          {
            name: 'maxTravelPercent',
            label: 'Travel, at most (%)',
            kind: 'number',
          },
          {
            name: 'willingToDoShifts',
            label: 'Night or rotating shifts?',
            kind: 'yesNo',
          },
          { name: 'willingToBeOnCall', label: 'On call?', kind: 'yesNo' },
        ],
      },
      {
        title: 'Where',
        fields: [
          {
            name: 'cities',
            label: 'Cities',
            kind: 'list',
            description: 'Press Enter or comma after each city.',
          },
          {
            name: 'willingToRelocate',
            label: 'Willing to relocate?',
            kind: 'yesNo',
            isWide: true,
          },
        ],
      },
      {
        title: 'When you can start',
        fields: [
          {
            name: 'noticePeriodDays',
            label: 'Notice period (days)',
            kind: 'number',
            description: '0 means at once.',
          },
          {
            name: 'lastWorkingDay',
            label: 'Last working day',
            kind: 'date',
            description: 'If you have already resigned.',
          },
          { name: 'earliestStart', label: 'Earliest start', kind: 'date' },
        ],
      },
      {
        title: 'Companies to avoid',
        description: 'Jobs there score low.',
        fields: [
          {
            name: 'companiesToAvoid',
            label: 'Companies',
            kind: 'list',
            description: 'Press Enter after each company.',
            allowsCommas: true,
          },
        ],
      },
    ],
  },

  pay: {
    label: 'Pay',
    isOneCard: true,
    blocks: [
      {
        fields: [
          {
            name: 'payCurrency',
            label: 'Currency',
            kind: 'select',
            options: CURRENCY_LABELS,
          },
          {
            name: 'payPeriod',
            label: 'Period',
            kind: 'select',
            options: PAY_PERIOD_LABELS,
          },
        ],
      },
      {
        title: 'Now',
        fields: [
          { name: 'currentFixedPay', label: 'Fixed', kind: 'amount' },
          {
            name: 'currentVariablePay',
            label: 'Variable',
            kind: 'amount',
            description: 'Bonus and incentives.',
          },
        ],
      },
      {
        title: 'Next',
        fields: [
          { name: 'expectedPay', label: 'Expected', kind: 'amount' },
          {
            name: 'minimumPay',
            label: 'Minimum',
            kind: 'amount',
            description: 'You would say no to less.',
          },
        ],
      },
    ],
  },
} satisfies Partial<Record<keyof ProfileFacts, FactsPage>>;

type FactsPageSection = keyof typeof PAGES;

/** A section with single facts that is only fields. */
export function FactsPanel({ section }: { section: FactsPageSection }) {
  const { data, error, reload, refresh } =
    useSections<FactsPageSection>(section);
  if (!data) return <LoadState error={error} onRetry={reload} />;
  return (
    <FactsPageForm section={section} facts={data[section]} refresh={refresh} />
  );
}

function FactsPageForm({
  section,
  facts,
  refresh,
}: {
  section: FactsPageSection;
  facts: object;
  refresh: () => Promise<void>;
}) {
  const { label, blocks, isOneCard }: FactsPage = PAGES[section];
  const form = useFactsForm(
    section,
    blocks.flatMap(({ fields }) => fields),
    facts,
    refresh,
  );
  const fieldsOf = (fields: FieldInfo[]) => (
    <EntryFields
      fields={fields}
      values={form.values}
      errors={form.errors}
      onChange={form.change}
    />
  );

  if (isOneCard) {
    return (
      <FactsCard form={form} label={label}>
        {blocks.map(({ title, fields }, index) => (
          <div key={index} className="flex flex-col gap-4">
            {title && <h2 className="font-medium">{title}</h2>}
            {fieldsOf(fields)}
          </div>
        ))}
      </FactsCard>
    );
  }
  return (
    <FormShell
      form={form}
      label={label}
      saveLabel="Save changes"
      showsSaved
      className="gap-4"
    >
      {blocks.map(({ title, description, fields }) => (
        <Card key={title}>
          <CardHeader>
            <CardTitle>
              <h2>{title}</h2>
            </CardTitle>
            {description && <CardDescription>{description}</CardDescription>}
          </CardHeader>
          <CardContent>{fieldsOf(fields)}</CardContent>
        </Card>
      ))}
    </FormShell>
  );
}
