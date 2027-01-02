import { LockIcon } from 'lucide-react';

/** Who can read a private section. */
export function PrivateNote() {
  return (
    <div
      role="note"
      className="flex items-center gap-3 rounded-xl bg-muted p-4 text-sm"
    >
      <span className="grid size-8 shrink-0 place-items-center rounded-full bg-background">
        <LockIcon aria-hidden className="size-4" />
      </span>
      <p className="min-w-0">
        Only you see this here. Agents that score jobs or write resumes never
        get it. An agent that fills in applications needs your separate
        permission.
      </p>
    </div>
  );
}
