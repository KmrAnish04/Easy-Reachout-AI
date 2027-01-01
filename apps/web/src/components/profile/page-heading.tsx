import Link from 'next/link';
import { ChevronLeftIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PageHeadingProps {
  title: string;
  intro?: string;
  /** Where "back" goes. By default the overview, and only without the menu. */
  back?: { href: string; label: string };
}

export function PageHeading({ title, intro, back }: PageHeadingProps) {
  return (
    <div className="flex flex-col items-start">
      <Link
        href={back?.href ?? '/profile'}
        data-touch
        className={cn(
          '-ml-1 flex h-8 items-center gap-1 text-sm text-muted-foreground hover:text-foreground',
          !back && 'xl:hidden',
        )}
      >
        <ChevronLeftIcon className="size-4" />
        {back?.label ?? 'Profile'}
      </Link>
      <h1 className="text-3xl font-bold">{title}</h1>
      {intro && <p className="text-pretty text-muted-foreground">{intro}</p>}
    </div>
  );
}
