---
category: Forms
---

A one-line text field. Takes every `<input>` prop. Put it in a `Field` with a `FieldLabel`; a placeholder isn't a label. For an icon or button inside the field, use `InputGroup`.

## Example

```jsx
<Field>
  <FieldLabel htmlFor="company">Company</FieldLabel>
  <Input id="company" placeholder="Acme" />
</Field>
```
