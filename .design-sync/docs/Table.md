---
category: Display
---

A data table. It scrolls sideways by itself when it's too wide.

Parts: `TableHeader` and `TableBody` hold `TableRow`s; header cells are `TableHead`, others `TableCell`. Optional: `TableFooter`, `TableCaption`. Each takes the props of its HTML element.

- Status goes in a `Badge`. Right-align numbers with `text-right tabular-nums` on both the head and the cell.
- On phones, show each row as a `Card` instead.

## Example

```jsx
<Table>
  <TableHeader>
    <TableRow>
      <TableHead>Title</TableHead>
      <TableHead>Status</TableHead>
    </TableRow>
  </TableHeader>
  <TableBody>
    <TableRow>
      <TableCell className="font-medium">Frontend Developer</TableCell>
      <TableCell><Badge>Applied</Badge></TableCell>
    </TableRow>
  </TableBody>
</Table>
```
