# Building with EasyReachOut

A job-hunt organizer. The look is calm and light: white surfaces, thin borders, one blue for the main action, fully rounded buttons and fields, Inter for all text. Built on Base UI and Tailwind.

## Setup

- No provider or wrapper is needed. Load `components/bundle.css` and `components/bundle.js`; everything is on `window.EasyReachOut`.
- Colours follow the page: light by default, dark inside an element with `class="dark"`. Put `bg-background text-foreground font-sans` on the root of the design.
- Compound components are used through their parts (`CardHeader`, `FieldLabel`, `TableRow`). The parts have no page of their own: they are listed in the README of their parent, and are on `window.EasyReachOut` too.
- To render another element, pass it as `render`, such as `<AlertDialogTrigger render={<Button />}>`. There is no `asChild`.

## Styling

Use component props first (`variant`, `size`, `orientation`). For your own layout use the Tailwind classes below. The stylesheet is already compiled, so **a class that isn't in `components/bundle.css` does nothing**: no arbitrary values such as `w-[340px]`, and no palette colours such as `bg-blue-500`. For anything else use an inline style with a token, such as `style={{ maxWidth: 340, color: 'var(--muted-foreground)' }}`.

| For | Classes |
|---|---|
| Layout | `flex`, `grid`, `flex-col`, `flex-wrap`, `flex-1`, `grid-cols-1` to `grid-cols-6` and `grid-cols-12`, `col-span-*`, `items-*`, `justify-*` |
| Spacing | `gap-*`, `p-*`, `px-*`, `m-*`, `mt-*` with 0, 1, 2, 3, 4, 5, 6, 8, 10, 12, 16. Space children with `gap-*`, not margins |
| Size | `w-full`, `w-64`, `h-16`, `size-4`, `min-h-screen`, `min-w-0`, `max-w-sm` to `max-w-7xl` |
| Surfaces | `bg-background`, `bg-card`, `bg-muted`, `bg-primary`, `bg-sidebar`, `bg-sidebar-accent` |
| Text colour | `text-foreground`, `text-muted-foreground`, `text-primary`, `text-destructive`, `text-sidebar-foreground` |
| States | `bg-success/10 text-success-foreground`, and the same with `warning` and `info` |
| Type | `text-xs` to `text-4xl`, `font-medium`, `font-semibold`, `tracking-tight`, `tabular-nums`, `truncate` |
| Edges | `border`, `border-b`, `border-border`, `rounded-lg`, `rounded-2xl`, `shadow-sm` |

Layout, spacing, size and text size also work with `sm:`, `md:` and `lg:`. Page titles are `text-2xl font-semibold tracking-tight`; secondary text is `text-sm text-muted-foreground`.

## Rules

- One `default` Button per view. Deleting uses `variant="destructive"` and an `AlertDialog`.
- Every form control sits in a `Field` with a `FieldLabel`; fields sit in a `FieldGroup`.
- Icons are on `window.EasyReachOut` with Lucide names (`PlusIcon`, `SearchIcon`, `BriefcaseIcon`, `CalendarIcon`, `Trash2Icon`). In a Button give them `data-icon="inline-start"` and no size. App code imports them from `lucide-react`.
- There is no dropdown menu, dialog with a form, tabs, tooltip, date picker or sidebar component yet. Use `NativeSelect`, `<Input type="date">` or a plain layout, and say so.
- Write plainly, in sentence case: "Add job", "Couldn't save the job. Try again."

## Where the truth is

Read `components/<Name>/README.md` before using a component, and `components/index.d.ts` for its props. Tokens are in `tokens.css` and `tokens.json`; the compiled classes are in `components/bundle.css`.

## Example

```jsx
const { Badge, Button, Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle, PlusIcon } = window.EasyReachOut;

<main className="mx-auto flex max-w-5xl flex-col gap-6 p-6">
  <div className="flex items-center justify-between gap-4">
    <h1 className="text-2xl font-semibold tracking-tight">Jobs</h1>
    <Button>
      <PlusIcon data-icon="inline-start" />
      Add job
    </Button>
  </div>
  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
    <Card>
      <CardHeader>
        <CardTitle>Frontend Developer</CardTitle>
        <CardDescription>Acme, Bengaluru</CardDescription>
        <CardAction>
          <Badge>Applied</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="text-muted-foreground">Follow up on 28 December.</CardContent>
    </Card>
  </div>
</main>
```
