---
category: Feedback
---

A message inside the page, such as a failed save. Parts: an optional icon first, `AlertTitle`, `AlertDescription`, and `AlertAction` for a button at the top right.

- `variant="destructive"` for errors, `default` for everything else.
- Say what happened and what to do next.

## Example

```jsx
<Alert variant="destructive">
  <CircleAlertIcon />
  <AlertTitle>Couldn't save the job</AlertTitle>
  <AlertDescription>Check your connection and try again.</AlertDescription>
</Alert>
```
