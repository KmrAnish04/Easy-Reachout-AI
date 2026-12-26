---
category: Forms
---

Turns a setting on or off right away. `checked` with `onCheckedChange`, or `defaultChecked`. `size` is `default` or `sm`. Put it in a horizontal `Field`, after its text.

## Example

```jsx
<Field orientation="horizontal">
  <FieldContent>
    <FieldLabel htmlFor="reminders">Follow-up reminders</FieldLabel>
    <FieldDescription>Shown at the top of your jobs list.</FieldDescription>
  </FieldContent>
  <Switch id="reminders" defaultChecked />
</Field>
```
