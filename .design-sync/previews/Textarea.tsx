import { Field, FieldError, FieldLabel, Textarea } from 'easyreachout-ui';

export const Notes = () => (
  <Field>
    <FieldLabel htmlFor="t-notes">Notes</FieldLabel>
    <Textarea
      id="t-notes"
      defaultValue="Mention the dashboard project. Priya prefers email."
    />
  </Field>
);

export const Invalid = () => (
  <Field invalid>
    <FieldLabel htmlFor="t-desc">Description</FieldLabel>
    <Textarea id="t-desc" placeholder="Paste the job description" />
    <FieldError>Paste at least a few lines of the post.</FieldError>
  </Field>
);

export const Disabled = () => (
  <Field data-disabled>
    <FieldLabel htmlFor="t-old">Old notes</FieldLabel>
    <Textarea id="t-old" defaultValue="This job is closed." disabled />
  </Field>
);
