---
category: Forms
---

A text field with an icon, text or button inside it.

Parts: `InputGroupInput` or `InputGroupTextarea` (never a plain `Input` or `Textarea`), and `InputGroupAddon` with `align`: `inline-start` (default), `inline-end`, `block-start` or `block-end`. Inside an addon: an icon, `InputGroupText`, or `InputGroupButton` (`size`: `xs`, `sm`, `icon-xs`, `icon-sm`).

- Write the input first and the addon after it; `align` places it.

## Example

```jsx
<InputGroup>
  <InputGroupInput type="search" placeholder="Search jobs" aria-label="Search jobs" />
  <InputGroupAddon>
    <SearchIcon />
  </InputGroupAddon>
</InputGroup>
```
