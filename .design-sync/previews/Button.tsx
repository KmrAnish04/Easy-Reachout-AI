import { Button, PlusIcon, Spinner, Trash2Icon } from 'easyreachout-ui';

const row = 'flex flex-wrap items-center gap-3';

export const Variants = () => (
  <div className={row}>
    <Button>Add job</Button>
    <Button variant="outline">Edit</Button>
    <Button variant="secondary">Export</Button>
    <Button variant="ghost">Cancel</Button>
    <Button variant="destructive">Delete</Button>
    <Button variant="link">View post</Button>
  </div>
);

export const Sizes = () => (
  <div className={row}>
    <Button size="xs">Extra small</Button>
    <Button size="sm">Small</Button>
    <Button>Default</Button>
    <Button size="lg">Large</Button>
  </div>
);

export const WithIcons = () => (
  <div className={row}>
    <Button>
      <PlusIcon data-icon="inline-start" />
      Add job
    </Button>
    <Button variant="outline" size="icon" aria-label="Delete">
      <Trash2Icon />
    </Button>
  </div>
);

export const DisabledAndSaving = () => (
  <div className={row}>
    <Button disabled>Save job</Button>
    <Button disabled>
      <Spinner data-icon="inline-start" />
      Saving
    </Button>
  </div>
);
