import {
  Field,
  FieldContent,
  FieldDescription,
  FieldLabel,
  FieldTitle,
  RadioGroup,
  RadioGroupItem,
} from 'easyreachout-ui';

export const List = () => (
  <RadioGroup defaultValue="email" aria-label="Way to apply">
    <Field orientation="horizontal">
      <RadioGroupItem value="email" id="r-email" />
      <FieldLabel htmlFor="r-email">Email</FieldLabel>
    </Field>
    <Field orientation="horizontal">
      <RadioGroupItem value="whatsapp" id="r-whatsapp" />
      <FieldLabel htmlFor="r-whatsapp">WhatsApp</FieldLabel>
    </Field>
    <Field orientation="horizontal" data-disabled>
      <RadioGroupItem value="phone" id="r-phone" disabled />
      <FieldLabel htmlFor="r-phone">Phone</FieldLabel>
    </Field>
  </RadioGroup>
);

export const ChoiceCards = () => (
  <RadioGroup defaultValue="fast" aria-label="Model">
    <FieldLabel htmlFor="r-fast">
      <Field orientation="horizontal">
        <FieldContent>
          <FieldTitle>Fast</FieldTitle>
          <FieldDescription>Good for filling in job posts.</FieldDescription>
        </FieldContent>
        <RadioGroupItem value="fast" id="r-fast" />
      </Field>
    </FieldLabel>
    <FieldLabel htmlFor="r-careful">
      <Field orientation="horizontal">
        <FieldContent>
          <FieldTitle>Careful</FieldTitle>
          <FieldDescription>Better for writing messages.</FieldDescription>
        </FieldContent>
        <RadioGroupItem value="careful" id="r-careful" />
      </Field>
    </FieldLabel>
  </RadioGroup>
);
