import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSeparator,
  FieldSet,
  Input,
  NativeSelect,
  NativeSelectOption,
  Switch,
} from 'easyreachout-ui';

export const JobForm = () => (
  <FieldSet>
    <FieldLegend>Job</FieldLegend>
    <FieldDescription>Only the title is required.</FieldDescription>
    <FieldGroup>
      <Field>
        <FieldLabel htmlFor="f-title">Job title</FieldLabel>
        <Input id="f-title" defaultValue="Frontend Developer" />
        <FieldDescription>As written in the job post.</FieldDescription>
      </Field>
      <Field>
        <FieldLabel htmlFor="f-mode">Work mode</FieldLabel>
        <NativeSelect id="f-mode" defaultValue="hybrid" className="w-full">
          <NativeSelectOption value="onsite">On-site</NativeSelectOption>
          <NativeSelectOption value="hybrid">Hybrid</NativeSelectOption>
          <NativeSelectOption value="remote">Remote</NativeSelectOption>
        </NativeSelect>
      </Field>
    </FieldGroup>
  </FieldSet>
);

export const Invalid = () => (
  <Field invalid>
    <FieldLabel htmlFor="f-link">Link to the post</FieldLabel>
    <Input id="f-link" defaultValue="example.com/job" />
    <FieldError>Start the link with http:// or https://</FieldError>
  </Field>
);

export const Disabled = () => (
  <Field data-disabled>
    <FieldLabel htmlFor="f-source">Source</FieldLabel>
    <Input id="f-source" defaultValue="LinkedIn" disabled />
  </Field>
);

export const Horizontal = () => (
  <FieldGroup>
    <Field orientation="horizontal">
      <FieldContent>
        <FieldLabel htmlFor="f-remind">Follow-up reminders</FieldLabel>
        <FieldDescription>Shown at the top of your jobs list.</FieldDescription>
      </FieldContent>
      <Switch id="f-remind" defaultChecked />
    </Field>
    <FieldSeparator />
    <Field orientation="horizontal">
      <FieldContent>
        <FieldLabel htmlFor="f-closed">Hide closed jobs</FieldLabel>
        <FieldDescription>You can still find them by search.</FieldDescription>
      </FieldContent>
      <Switch id="f-closed" />
    </Field>
  </FieldGroup>
);
