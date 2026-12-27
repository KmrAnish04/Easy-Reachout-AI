import type { Permission } from '@easy-reachout-ai/shared';

export const DAY_MS = 24 * 60 * 60 * 1000;
const SOON_DAYS = 7;

export const PERMISSIONS: {
  value: Permission;
  title: string;
  description: string;
}[] = [
  {
    value: 'jobs:read',
    title: 'See jobs',
    description:
      'Search your list and open a job, with its notes and contacts.',
  },
  {
    value: 'jobs:write',
    title: 'Add and change jobs',
    description: 'Save new jobs, edit them and change their status.',
  },
];

/** What a token may do, such as "Can see, add and change jobs". */
export function describePermissions(permissions: Permission[]): string {
  const canRead = permissions.includes('jobs:read');
  const canWrite = permissions.includes('jobs:write');
  if (canRead && canWrite) return 'Can see, add and change jobs';
  if (canRead) return 'Can only see jobs';
  if (canWrite) return 'Can only add and change jobs';
  return "Can't do anything";
}

/**
 * `daysLeft` is set only in the last week. It counts calendar days, so it
 * agrees with the date shown next to it: 0 is later today.
 */
export function expiryOf(expiresAt: string): {
  isExpired: boolean;
  daysLeft: number | null;
} {
  const end = new Date(expiresAt);
  const now = new Date();
  if (end <= now) return { isExpired: true, daysLeft: null };
  // Rounded, because a day is 23 or 25 hours when the clocks change.
  const days = Math.round(
    (end.setHours(0, 0, 0, 0) - now.setHours(0, 0, 0, 0)) / DAY_MS,
  );
  return { isExpired: false, daysLeft: days <= SOON_DAYS ? days : null };
}

export function describeDaysLeft(days: number): string {
  if (days === 0) return 'Expires today';
  return days === 1 ? 'Expires tomorrow' : `Expires in ${days} days`;
}
