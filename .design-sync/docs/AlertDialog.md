---
category: Feedback
---

Asks the user to confirm something that can't be undone. It blocks the page until they choose.

Parts: `AlertDialogTrigger` (pass the button as `render`), then `AlertDialogContent` with `AlertDialogHeader` (`AlertDialogMedia` for an icon, `AlertDialogTitle`, `AlertDialogDescription`) and `AlertDialogFooter` (`AlertDialogCancel`, `AlertDialogAction`). The content brings its own overlay and portal.

- The title is required. Name the thing being deleted.
- `AlertDialogAction` is a `Button` and takes its props. It doesn't close the dialog by itself: control `open` and close it when the action is done.
- `size="sm"` on `AlertDialogContent` makes a narrow one.

## Example

```jsx
<AlertDialog>
  <AlertDialogTrigger render={<Button variant="destructive" />}>
    Delete
  </AlertDialogTrigger>
  <AlertDialogContent>
    <AlertDialogHeader>
      <AlertDialogTitle>Delete this job?</AlertDialogTitle>
      <AlertDialogDescription>
        Its people and status history are deleted too.
      </AlertDialogDescription>
    </AlertDialogHeader>
    <AlertDialogFooter>
      <AlertDialogCancel>Cancel</AlertDialogCancel>
      <AlertDialogAction variant="destructive">Delete</AlertDialogAction>
    </AlertDialogFooter>
  </AlertDialogContent>
</AlertDialog>
```
