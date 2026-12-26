---
category: Actions
---

Starts an action. Use one `default` button per view for the main action, `outline` or `secondary` beside it, `ghost` for quiet toolbar actions and `destructive` for deleting.

- Icons go inside as children, with `data-icon="inline-start"` or `"inline-end"` and no size class.
- Icon-only buttons use `size="icon"` (or `icon-xs`, `icon-sm`, `icon-lg`) and need an `aria-label`.
- There is no loading prop: set `disabled` and put a `Spinner` inside.
- A link that looks like a button: `<Button nativeButton={false} render={<a href="/jobs" />}>Jobs</Button>`.

## Example

```jsx
<Button>
  <PlusIcon data-icon="inline-start" />
  Add job
</Button>
<Button variant="outline" size="icon" aria-label="Delete">
  <Trash2Icon />
</Button>
<Button disabled>
  <Spinner data-icon="inline-start" />
  Saving
</Button>
```
