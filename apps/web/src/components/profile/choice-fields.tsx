'use client';

import { Checkbox as CheckboxPrimitive } from '@base-ui/react/checkbox';
import { Radio as RadioPrimitive } from '@base-ui/react/radio';
import { FieldError, FieldLegend, FieldSet } from '@/components/ui/field';
import { RadioGroup } from '@/components/ui/radio-group';
import { cn } from '@/lib/utils';

const PILL =
  'inline-flex h-8 cursor-pointer items-center justify-center rounded-full border border-transparent px-3.5 text-sm font-medium whitespace-nowrap text-muted-foreground outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 data-checked:bg-primary data-checked:text-primary-foreground';

/** Radios need a value, and '' is how forms say "not answered". */
const NOT_ANSWERED = 'none';

const YES_NO = { true: 'Yes', false: 'No' };

interface AnswerFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  /** Besides "Not answered", which is always there. */
  options?: Record<string, string>;
  className?: string;
}

/** A question where "not answered" is a choice of its own, unlike "no". */
export function AnswerField({
  label,
  value,
  onChange,
  options = YES_NO,
  className,
}: AnswerFieldProps) {
  return (
    <FieldSet className={cn('min-w-0', className)}>
      <FieldLegend variant="label">{label}</FieldLegend>
      <RadioGroup
        aria-label={label}
        value={value || NOT_ANSWERED}
        onValueChange={(next) =>
          onChange(next === NOT_ANSWERED ? '' : String(next))
        }
        className="flex w-fit max-w-full flex-wrap gap-0.5 rounded-3xl bg-muted p-0.5"
      >
        {Object.entries(options).map(([option, text]) => (
          <RadioPrimitive.Root
            key={option}
            value={option}
            data-touch
            className={PILL}
          >
            {text}
          </RadioPrimitive.Root>
        ))}
        <RadioPrimitive.Root
          value={NOT_ANSWERED}
          data-touch
          className={cn(
            PILL,
            'data-checked:border-input data-checked:bg-background data-checked:text-foreground',
          )}
        >
          Not answered
        </RadioPrimitive.Root>
      </RadioGroup>
    </FieldSet>
  );
}

interface ChoicesFieldProps {
  label: string;
  values: string[];
  options: Record<string, string>;
  onChange: (values: string[]) => void;
  error?: string;
  className?: string;
}

/** Any number of a few choices. */
export function ChoicesField({
  label,
  values,
  options,
  onChange,
  error,
  className,
}: ChoicesFieldProps) {
  return (
    <FieldSet className={cn('min-w-0', className)}>
      <FieldLegend variant="label">{label}</FieldLegend>
      <div className="flex flex-wrap gap-2">
        {Object.entries(options).map(([option, text]) => (
          <CheckboxPrimitive.Root
            key={option}
            checked={values.includes(option)}
            onCheckedChange={(isChecked) =>
              onChange(
                isChecked
                  ? [...values, option]
                  : values.filter((other) => other !== option),
              )
            }
            data-touch
            className={cn(PILL, 'border-input data-checked:border-primary')}
          >
            {text}
          </CheckboxPrimitive.Root>
        ))}
      </div>
      <FieldError>{error}</FieldError>
    </FieldSet>
  );
}
