---
category: Forms
---

The text label of a control. In a form, use `FieldLabel` inside a `Field` instead. Use `Label` alone only outside forms, with `htmlFor`.

## Example

```jsx
<div className="flex items-center gap-2">
  <Switch id="alerts" />
  <Label htmlFor="alerts">Follow-up alerts</Label>
</div>
```
