'use client';

import {
  demographicFields,
  type DemographicField,
  type ProfileFacts,
} from '@easy-reachout-ai/shared';
import {
  DateField,
  SelectField,
  TextField,
} from '@/components/jobs/form-fields';
import { Checkbox } from '@/components/ui/checkbox';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { useIsMobile } from '@/hooks/use-mobile';
import { AnswerField } from './choice-fields';
import type { FieldInfo } from './entry-fields';
import { FactsCard, useFactsForm } from './facts-form';
import { LoadState } from './load-state';
import { useSections } from './use-sections';

const DECLINED = 'declined';
const DECLINED_LABEL = 'Prefer not to say';
const ANSWERS = { true: 'Yes', false: 'No', [DECLINED]: DECLINED_LABEL };

type Question = FieldInfo & { code: DemographicField };

const TEXTS: Question[] = [
  {
    code: 'DATE_OF_BIRTH',
    name: demographicFields.DATE_OF_BIRTH,
    label: 'Date of birth',
    kind: 'date',
  },
  { code: 'GENDER', name: demographicFields.GENDER, label: 'Gender' },
  {
    code: 'PRONOUNS',
    name: demographicFields.PRONOUNS,
    label: 'Pronouns',
    placeholder: 'she/her',
  },
  { code: 'ETHNICITY', name: demographicFields.ETHNICITY, label: 'Ethnicity' },
  {
    code: 'ORIENTATION',
    name: demographicFields.ORIENTATION,
    label: 'Orientation',
  },
];

const YES_NO: Question[] = [
  {
    code: 'VETERAN',
    name: demographicFields.VETERAN,
    label: 'Are you a veteran?',
    kind: 'yesNo',
  },
  {
    code: 'DISABILITY',
    name: demographicFields.DISABILITY,
    label: 'Do you have a disability?',
    kind: 'yesNo',
  },
];

const FIELDS: FieldInfo[] = [
  ...TEXTS,
  ...YES_NO,
  { name: 'declinedDemographics', label: DECLINED_LABEL, kind: 'choices' },
];

export function DemographicsPanel() {
  const { data, error, reload, refresh } = useSections('demographics');
  if (!data) return <LoadState error={error} onRetry={reload} />;
  return (
    <DemographicsForm demographics={data.demographics} refresh={refresh} />
  );
}

function DemographicsForm({
  demographics,
  refresh,
}: {
  demographics: ProfileFacts['demographics'];
  refresh: () => Promise<void>;
}) {
  const isMobile = useIsMobile();
  const form = useFactsForm('demographics', FIELDS, demographics, refresh);
  const { values, errors, change } = form;
  const declined = values.declinedDemographics as string[];

  /** An answer and "prefer not to say" replace each other. */
  const answer = ({ code, name }: Question, value: string) => {
    const others = declined.filter((other) => other !== code);
    change(
      value === DECLINED
        ? { [name]: '', declinedDemographics: [...others, code] }
        : { [name]: value, declinedDemographics: others },
    );
  };

  return (
    <FactsCard form={form} label="Demographics">
      <FieldGroup className="grid items-start gap-5 sm:grid-cols-2">
        {TEXTS.map((question) => {
          const { code, name, label, kind, placeholder } = question;
          const isDeclined = declined.includes(code);
          const Input = kind === 'date' ? DateField : TextField;
          return (
            <div key={name} className="flex min-w-0 flex-col gap-2.5">
              <Input
                name={name}
                label={label}
                value={String(values[name])}
                onChange={(value) => answer(question, value)}
                error={errors[name]}
                placeholder={placeholder}
                disabled={isDeclined}
              />
              <Field orientation="horizontal" data-touch>
                <Checkbox
                  id={`declined-${name}`}
                  aria-label={`${DECLINED_LABEL}: ${label}`}
                  checked={isDeclined}
                  onCheckedChange={(isChecked) =>
                    answer(question, isChecked ? DECLINED : '')
                  }
                />
                <FieldLabel
                  htmlFor={`declined-${name}`}
                  className="font-normal text-muted-foreground"
                >
                  {DECLINED_LABEL}
                </FieldLabel>
              </Field>
            </div>
          );
        })}
        {YES_NO.map((question) => {
          const { code, name, label } = question;
          const props = {
            label,
            value: declined.includes(code) ? DECLINED : String(values[name]),
            onChange: (value: string) => answer(question, value),
            className: 'sm:col-span-2',
          };
          // Four choices don't fit next to each other on a phone.
          return isMobile ? (
            <SelectField
              key={name}
              {...props}
              name={name}
              options={ANSWERS}
              emptyLabel="Not answered"
            />
          ) : (
            <AnswerField key={name} {...props} options={ANSWERS} />
          );
        })}
      </FieldGroup>
    </FactsCard>
  );
}
