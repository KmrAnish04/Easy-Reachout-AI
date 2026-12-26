import { Field, FieldLabel, Input } from 'easyreachout-ui';

export const Text = () => (
  <Field>
    <FieldLabel htmlFor="i-company">Company</FieldLabel>
    <Input id="i-company" placeholder="Acme" />
  </Field>
);

export const Filled = () => (
  <Field>
    <FieldLabel htmlFor="i-email">Recruiter's email</FieldLabel>
    <Input id="i-email" type="email" defaultValue="priya@example.com" />
  </Field>
);

export const Invalid = () => (
  <Field invalid>
    <FieldLabel htmlFor="i-link">Link</FieldLabel>
    <Input id="i-link" type="url" defaultValue="example.com/job" />
  </Field>
);

export const Disabled = () => (
  <Field data-disabled>
    <FieldLabel htmlFor="i-source">Source</FieldLabel>
    <Input id="i-source" defaultValue="LinkedIn" disabled />
  </Field>
);
