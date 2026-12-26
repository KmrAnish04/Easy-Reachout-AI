import { Separator } from 'easyreachout-ui';

export const Horizontal = () => (
  <div className="flex w-full flex-col gap-3 text-sm">
    <span className="font-medium">Ways to apply</span>
    <Separator />
    <span className="text-muted-foreground">Apply link, email</span>
  </div>
);

export const Vertical = () => (
  <div className="flex h-5 items-center gap-3 text-sm">
    <span>Remote</span>
    <Separator orientation="vertical" />
    <span>Full-time</span>
    <Separator orientation="vertical" />
    <span>0 to 2 years</span>
  </div>
);
