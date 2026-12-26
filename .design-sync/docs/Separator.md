---
category: Display
---

A thin line between groups. `orientation` is `horizontal` (default) or `vertical`; a vertical one needs a flex row with a height. Use it instead of a border on a div.

## Example

```jsx
<div className="flex h-5 items-center gap-3 text-sm">
  <span>Remote</span>
  <Separator orientation="vertical" />
  <span>Full-time</span>
</div>
```
