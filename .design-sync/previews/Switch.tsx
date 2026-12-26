import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  Switch,
} from 'easyreachout-ui';

export const InField = () => (
  <Field orientation="horizontal">
    <FieldContent>
      <FieldLabel htmlFor="s-remind">Follow-up reminders</FieldLabel>
      <FieldDescription>Shown at the top of your jobs list.</FieldDescription>
    </FieldContent>
    <Switch id="s-remind" defaultChecked />
  </Field>
);

export const States = () => (
  <div className="flex items-center gap-4">
    <Switch aria-label="Off" />
    <Switch aria-label="On" defaultChecked />
    <Switch aria-label="Small" size="sm" defaultChecked />
    <Switch aria-label="Disabled" disabled />
  </div>
);
