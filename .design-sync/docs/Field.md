---
category: Forms
---

Lays out one form control with its label, help text and error. Every control in a form goes in a `Field`, and the fields go in a `FieldGroup`.

Parts: `FieldLabel` (needs `htmlFor`), `FieldDescription`, `FieldError`, `FieldContent` (label and description stacked beside a switch or radio), `FieldTitle`, `FieldSeparator`, `FieldSet` with `FieldLegend` for a group of related fields.

- `invalid` on `Field` turns it red and sets `aria-invalid` on the `Input`, `Textarea` or `Switch` inside. A `NativeSelect` also needs its own `aria-invalid`.
- Disabled: `data-disabled` on `Field` and `disabled` on the control.
- `orientation="horizontal"` puts the control beside its text.

## Example

```jsx
<FieldGroup>
  <Field>
    <FieldLabel htmlFor="title">Job title</FieldLabel>
    <Input id="title" />
    <FieldDescription>As written in the job post.</FieldDescription>
  </Field>
  <Field invalid>
    <FieldLabel htmlFor="link">Link to the post</FieldLabel>
    <Input id="link" defaultValue="example.com/job" />
    <FieldError>Start the link with http:// or https://</FieldError>
  </Field>
</FieldGroup>
```
