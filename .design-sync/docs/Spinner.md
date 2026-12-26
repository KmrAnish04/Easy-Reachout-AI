---
category: Feedback
---

A small spinning icon for something in progress. It announces "Loading"; change that with `aria-label`. Inside a `Button`, add `data-icon="inline-start"`. Size it with `size-*`.

## Example

```jsx
<Button disabled>
  <Spinner data-icon="inline-start" />
  Saving
</Button>
```
