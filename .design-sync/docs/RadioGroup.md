---
category: Forms
---

One choice from a few, all visible. Each `RadioGroupItem` has a `value` and an `id`, in a horizontal `Field` with its label. For more than about six choices use `NativeSelect`.

- Choice cards: wrap a horizontal `Field` in a `FieldLabel`, with `FieldContent` first and the item last.

## Example

```jsx
<RadioGroup defaultValue="email">
  <Field orientation="horizontal">
    <RadioGroupItem value="email" id="email" />
    <FieldLabel htmlFor="email">Email</FieldLabel>
  </Field>
  <Field orientation="horizontal">
    <RadioGroupItem value="phone" id="phone" />
    <FieldLabel htmlFor="phone">Phone</FieldLabel>
  </Field>
</RadioGroup>
```
