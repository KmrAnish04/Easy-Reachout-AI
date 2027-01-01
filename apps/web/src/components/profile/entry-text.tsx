import type { ReactNode } from 'react';

interface EntryTextProps {
  title: string;
  badges?: ReactNode;
  /** Smaller facts, one on each line. Empty ones are left out. */
  lines: (string | null | false)[];
  children?: ReactNode;
}

/** How an entry looks in its list. */
export function EntryText({ title, badges, lines, children }: EntryTextProps) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="min-w-0 font-medium">{title}</h3>
        {badges}
      </div>
      {lines.filter(Boolean).map((line, index) => (
        <p key={index} className="text-muted-foreground">
          {line}
        </p>
      ))}
      {children}
    </div>
  );
}
