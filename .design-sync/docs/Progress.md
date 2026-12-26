---
category: Feedback
---

Shows how much of something is used or done. `value` runs from 0 to `max` (100 by default); `null` means unknown.

- Put `ProgressLabel` and `ProgressValue` inside it for the text above the bar. The track and bar are drawn for you.
- Without a `ProgressLabel`, give it an `aria-label`.

## Example

```jsx
<Progress value={62}>
  <ProgressLabel>Monthly budget</ProgressLabel>
  <ProgressValue />
</Progress>
```
