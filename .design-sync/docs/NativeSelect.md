---
category: Forms
---

A dropdown that uses the browser's own menu. Options are `NativeSelectOption`, grouped with `NativeSelectOptGroup`. Takes every `<select>` prop except `size`, which is `default` or `sm`. It's as wide as its content: add `className="w-full"` to fill a form.

## Example

```jsx
<Field>
  <FieldLabel htmlFor="mode">Work mode</FieldLabel>
  <NativeSelect id="mode" defaultValue="remote" className="w-full">
    <NativeSelectOption value="remote">Remote</NativeSelectOption>
    <NativeSelectOption value="onsite">On-site</NativeSelectOption>
  </NativeSelect>
</Field>
```
