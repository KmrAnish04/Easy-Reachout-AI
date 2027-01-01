'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ProfileSectionOverview } from '@easy-reachout-ai/shared';
import { LockIcon } from 'lucide-react';
import { cn } from '@/lib/utils';
import { OverviewProvider, useOverview } from './overview-context';
import { SECTION_GROUPS, SECTIONS, type SectionGroup } from './sections';

// Fingers need more room than a mouse, so controls are taller on phones.
const TOUCH_SIZES =
  'max-md:**:data-[slot=input]:h-11 max-md:**:data-[slot=native-select]:h-11 max-md:**:data-touch:min-h-11 max-md:**:data-touch:min-w-11';

/** Around every profile page. Wide screens also get a menu of the sections. */
export function ProfileFrame({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  return (
    <OverviewProvider>
      <div
        className={cn(
          'mx-auto flex w-full max-w-5xl items-start gap-8 p-4',
          TOUCH_SIZES,
        )}
      >
        {pathname !== '/profile' && <SectionMenu pathname={pathname} />}
        <div className="flex min-w-0 flex-1 flex-col gap-4">{children}</div>
      </div>
    </OverviewProvider>
  );
}

const shortCount = (info: ProfileSectionOverview | undefined) => {
  if (!info) return '';
  if ('entries' in info) return info.entries || 'None';
  return `${info.answered} of ${info.answered + info.missing.length}`;
};

function SectionMenu({ pathname }: { pathname: string }) {
  const { overview } = useOverview();
  return (
    <nav
      aria-label="Profile sections"
      className="hidden w-54 shrink-0 flex-col gap-4 text-sm xl:flex"
    >
      <Link href="/profile" className="px-3 py-1.5 font-semibold">
        Profile
      </Link>
      {(Object.keys(SECTION_GROUPS) as SectionGroup[]).map((group) => {
        const sections = SECTIONS.filter(
          (info) => info.group === group && info.slug,
        );
        if (!sections.length) return null;
        return (
          <div key={group} className="flex flex-col">
            <span className="flex items-center gap-1.5 px-3 pb-1 text-xs text-muted-foreground">
              {group === 'private' && <LockIcon className="size-3" />}
              {SECTION_GROUPS[group].label}
            </span>
            {sections.map(({ section, slug, label }) => {
              const href = `/profile/${slug}`;
              const isCurrent =
                pathname === href || pathname.startsWith(`${href}/`);
              return (
                <Link
                  key={section}
                  href={href}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={cn(
                    'flex h-8 items-center justify-between gap-2 rounded-lg px-3 hover:bg-muted',
                    isCurrent && 'bg-muted font-medium',
                  )}
                >
                  {label}
                  <span className="text-xs font-normal text-muted-foreground tabular-nums">
                    {shortCount(
                      overview?.sections.find(
                        (info) => info.section === section,
                      ),
                    )}
                  </span>
                </Link>
              );
            })}
          </div>
        );
      })}
    </nav>
  );
}
