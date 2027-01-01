'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import type {
  ProfileContent,
  ProfileSectionOverview,
} from '@easy-reachout-ai/shared';
import { ChevronRightIcon, LockIcon } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { useRequest } from '@/hooks/use-request';
import { getProfileSections } from '@/lib/profile-api';
import { countOf, describeYears, joinParts } from '@/lib/profile-display';
import { cn } from '@/lib/utils';
import { LoadState } from './load-state';
import { useOverview } from './overview-context';
import {
  FIELD_LABELS,
  SECTION_GROUPS,
  SECTIONS,
  type SectionGroup,
} from './sections';

const loadGlance = (signal: AbortSignal) =>
  getProfileSections(['contact', 'summary'], signal);

export function ProfileOverviewPanel() {
  const { overview, error, reload } = useOverview();
  // The page is still useful without this, so an error here stays quiet.
  const { data: glance } = useRequest(loadGlance);

  if (!overview) return <LoadState error={error} onRetry={reload} />;

  const card = (group: SectionGroup) => (
    <GroupCard group={group} sections={overview.sections} />
  );
  return (
    <>
      {glance && <GlanceCard {...glance} />}
      <div className="grid items-start gap-4 lg:grid-cols-2">
        {card('career')}
        <div className="flex min-w-0 flex-col gap-4">
          {card('applications')}
          {card('private')}
        </div>
      </div>
    </>
  );
}

function GlanceCard({
  contact,
  summary,
}: Pick<ProfileContent, 'contact' | 'summary'>) {
  const { headline, years, internshipYears, currentJobs } = summary;
  const name = joinParts(
    [contact.preferredName ?? contact.legalFirstName, contact.legalLastName],
    ' ',
  );
  const facts: [string, string][] = [];
  if (years !== null) {
    facts.push([describeYears(years), 'of experience, from your job dates']);
  }
  if (internshipYears) {
    facts.push([
      describeYears(internshipYears),
      'in internships, counted apart',
    ]);
  }
  for (const { title, company } of currentJobs) {
    facts.push([title, `at ${company}`]);
  }
  const hasIntro = Boolean(name || headline);
  if (!hasIntro && !facts.length) return null;

  return (
    <Card role="region" aria-label="At a glance">
      <CardContent className="flex flex-col gap-4">
        {hasIntro && (
          <div className="wrap-anywhere">
            {name && <p className="text-xl font-semibold">{name}</p>}
            {headline && <p className="text-muted-foreground">{headline}</p>}
          </div>
        )}
        {hasIntro && facts.length > 0 && <Separator />}
        {facts.length > 0 && (
          <div className="grid gap-4 sm:grid-cols-3">
            {facts.map(([value, label], index) => (
              <div key={index} className="min-w-0 wrap-anywhere">
                <p className="text-xl font-semibold">{value}</p>
                <p className="text-muted-foreground">{label}</p>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function GroupCard({
  group,
  sections,
}: {
  group: SectionGroup;
  sections: ProfileSectionOverview[];
}) {
  const { label, description } = SECTION_GROUPS[group];
  return (
    <Card role="region" aria-label={label}>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          {group === 'private' && <LockIcon className="size-4" />}
          <h2>{label}</h2>
        </CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="-mb-3 divide-y border-t">
          {SECTIONS.filter((info) => info.group === group).map((info) => {
            const state = sections.find((s) => s.section === info.section);
            if (!state) return null;
            return (
              <li key={info.section}>
                <SectionRow href={info.slug && `/profile/${info.slug}`}>
                  <span className="flex justify-between gap-3">
                    <span className="font-medium">{info.label}</span>
                    <span className="shrink-0 text-muted-foreground tabular-nums">
                      {describeState(state)}
                    </span>
                  </span>
                  {'answered' in state && <Ticks {...state} />}
                  <span className="text-muted-foreground">
                    {info.hint ?? describeMissing(state)}
                  </span>
                </SectionRow>
              </li>
            );
          })}
        </ul>
      </CardContent>
    </Card>
  );
}

function SectionRow({
  href,
  children,
}: {
  href?: string;
  children: ReactNode;
}) {
  const content = (
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">{children}</span>
  );
  if (!href) return <div className="flex py-3">{content}</div>;
  return (
    <Link
      href={href}
      className="-mx-3 flex items-center gap-3 rounded-lg px-3 py-3 hover:bg-muted"
    >
      {content}
      <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
    </Link>
  );
}

/** One tick for each question. The count next to it says the same in words. */
function Ticks({ answered, missing }: { answered: number; missing: string[] }) {
  return (
    <span aria-hidden className="flex gap-[3px] py-1">
      {Array.from({ length: answered + missing.length }, (_, index) => (
        <span
          key={index}
          className={cn(
            'h-1 w-4.5 rounded-full',
            index < answered ? 'bg-sidebar-primary' : 'bg-border',
          )}
        />
      ))}
    </span>
  );
}

function describeState(state: ProfileSectionOverview): string {
  if ('entries' in state) {
    return state.entries
      ? countOf(state.entries, 'entry', 'entries')
      : 'Nothing yet';
  }
  return `${state.answered} of ${state.answered + state.missing.length}`;
}

function describeMissing(state: ProfileSectionOverview): string {
  if ('entries' in state) return '';
  if (!state.answered) return 'Nothing answered yet';
  if (!state.missing.length) return 'All answered';
  return `Missing: ${state.missing.map((field) => FIELD_LABELS[field] ?? field).join(', ')}`;
}
