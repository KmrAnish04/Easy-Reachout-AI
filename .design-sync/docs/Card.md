---
category: Display
---

Groups one subject, such as a job or a settings section.

Parts, in order: `CardHeader` (holds `CardTitle`, `CardDescription` and an optional `CardAction` at the top right), `CardContent`, `CardFooter`. All take `className` and children.

- Don't add padding yourself: the parts set it. `size="sm"` on `Card` tightens it.
- Lay out several cards with a grid and `gap-4`.

## Example

```jsx
<Card>
  <CardHeader>
    <CardTitle>Frontend Developer</CardTitle>
    <CardDescription>Acme, Bengaluru</CardDescription>
    <CardAction>
      <Badge>Applied</Badge>
    </CardAction>
  </CardHeader>
  <CardContent>Builds the customer dashboard.</CardContent>
  <CardFooter className="gap-2">
    <Button size="sm">View job</Button>
    <Button size="sm" variant="outline">Edit</Button>
  </CardFooter>
</Card>
```
