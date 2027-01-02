'use client';

import { Fragment, useState } from 'react';
import type { ProfileFacts } from '@easy-reachout-ai/shared';
import { PlusIcon } from 'lucide-react';
import { TextField } from '@/components/jobs/form-fields';
import { Button } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';
import { AnswerField } from './choice-fields';
import type { FieldInfo } from './entry-fields';
import { FactsCard, useFactsForm } from './facts-form';
import { LoadState } from './load-state';
import { useSections } from './use-sections';

type Screening = ProfileFacts['screening'];

const QUESTIONS: {
  name: keyof Screening;
  details: keyof Screening;
  label: string;
}[] = [
  {
    name: 'isOver18',
    details: 'over18Details',
    label: 'Are you over 18?',
  },
  {
    name: 'hasNonCompete',
    details: 'nonCompeteDetails',
    label: 'Do you have a non-compete agreement?',
  },
  {
    name: 'isGovernmentOfficial',
    details: 'governmentDetails',
    label: 'Are you, or is a close relative, a government official?',
  },
  {
    name: 'acceptsBackgroundCheck',
    details: 'backgroundCheckDetails',
    label: 'Do you agree to a background check?',
  },
  {
    name: 'hasDrivingLicence',
    details: 'drivingLicenceDetails',
    label: 'Do you have a driving licence?',
  },
  {
    name: 'hasSecurityClearance',
    details: 'securityClearanceDetails',
    label: 'Do you have a security clearance?',
  },
];

const FIELDS = QUESTIONS.flatMap(({ name, details, label }): FieldInfo[] => [
  { name, label, kind: 'yesNo' },
  { name: details, label: 'Details' },
]);

export function ScreeningPanel() {
  const { data, error, reload, refresh } = useSections('screening');
  if (!data) return <LoadState error={error} onRetry={reload} />;
  return <ScreeningForm screening={data.screening} refresh={refresh} />;
}

function ScreeningForm({
  screening,
  refresh,
}: {
  screening: Screening;
  refresh: () => Promise<void>;
}) {
  const form = useFactsForm('screening', FIELDS, screening, refresh);
  const { values, errors, change } = form;
  const [openDetails, setOpenDetails] = useState(() =>
    QUESTIONS.map(({ details }) => details).filter((name) => screening[name]),
  );
  /** The one just opened, which gets the cursor. */
  const [added, setAdded] = useState('');

  return (
    <FactsCard form={form} label="Screening questions">
      {QUESTIONS.map(({ name, details, label }, index) => (
        <Fragment key={name}>
          {index > 0 && <Separator />}
          <div className="flex flex-col items-start gap-3">
            <AnswerField
              label={label}
              value={String(values[name])}
              onChange={(value) => change({ [name]: value })}
            />
            {openDetails.includes(details) ? (
              <TextField
                name={details}
                label="Details"
                aria-label={`Details: ${label}`}
                value={String(values[details])}
                onChange={(value) => change({ [details]: value })}
                error={errors[details]}
                autoFocus={added === details}
              />
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                data-touch
                className="-ml-3"
                aria-label={`Add details: ${label}`}
                onClick={() => {
                  setOpenDetails([...openDetails, details]);
                  setAdded(details);
                }}
              >
                <PlusIcon data-icon="inline-start" />
                Add details
              </Button>
            )}
          </div>
        </Fragment>
      ))}
    </FactsCard>
  );
}
