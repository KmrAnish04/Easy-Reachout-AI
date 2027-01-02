import Link from 'next/link';
import type {
  ProfileSection,
  ProfileSectionOverview,
} from '@easy-reachout-ai/shared';
import { ChevronRightIcon } from 'lucide-react';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { SECTIONS } from './sections';

interface Start {
  section: ProfileSection;
  label: string;
  hint: string;
  /** One answer is enough, unless `needsAll`. Lists need one entry. */
  fields?: string[];
  needsAll?: boolean;
}

/** What almost every application form asks for. */
const STARTS: Start[] = [
  {
    section: 'contact',
    label: 'Contact',
    hint: 'Name, email and phone',
    fields: ['legalFirstName', 'legalLastName', 'applicationEmail', 'phone'],
    needsAll: true,
  },
  {
    section: 'links',
    label: 'LinkedIn link',
    hint: 'Asked on almost every form',
  },
  {
    section: 'work_authorization',
    label: 'Right to work',
    hint: 'Where you can work, and if you need a visa',
  },
  {
    section: 'preferences',
    label: 'Notice period',
    hint: 'Or the date you can start',
    fields: ['noticePeriodDays', 'earliestStart'],
  },
];

function isDone(
  { fields = [], needsAll }: Start,
  state: ProfileSectionOverview,
): boolean {
  if ('entries' in state) return state.entries > 0;
  const isAnswered = (field: string) => !state.missing.includes(field);
  return needsAll ? fields.every(isAnswered) : fields.some(isAnswered);
}

/** For new users. Each link goes once it's done, and then the card does. */
export function StartCard({
  sections,
}: {
  sections: ProfileSectionOverview[];
}) {
  const left = STARTS.filter((start) => {
    const state = sections.find(({ section }) => section === start.section);
    return state && !isDone(start, state);
  });
  if (!left.length) return null;
  return (
    <Card role="region" aria-label="Start here">
      <CardHeader>
        <CardTitle>
          <h2>Start here</h2>
        </CardTitle>
        <CardDescription>
          Most application forms ask for these. Fill in the rest whenever you
          like.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-3 sm:grid-cols-2">
          {left.map(({ section, label, hint }) => (
            <li key={section}>
              <Link
                href={`/profile/${SECTIONS.find((info) => info.section === section)?.slug}`}
                className="flex items-center justify-between gap-3 rounded-xl border px-4 py-3.5 hover:bg-muted"
              >
                <span className="flex min-w-0 flex-col">
                  <span className="font-medium">{label}</span>
                  <span className="text-muted-foreground">{hint}</span>
                </span>
                <ChevronRightIcon className="size-4 shrink-0 text-muted-foreground" />
              </Link>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}
