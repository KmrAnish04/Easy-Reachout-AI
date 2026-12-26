import { Button, Spinner } from 'easyreachout-ui';

export const Sizes = () => (
  <div className="flex items-center gap-4">
    <Spinner />
    <Spinner className="size-6" />
    <Spinner className="size-8" />
  </div>
);

export const WithText = () => (
  <div className="flex items-center gap-2 text-sm text-muted-foreground">
    <Spinner />
    Loading your jobs
  </div>
);

export const InButton = () => (
  <Button disabled>
    <Spinner data-icon="inline-start" />
    Saving
  </Button>
);
