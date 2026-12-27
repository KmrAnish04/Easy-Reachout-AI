/** For @db.Date columns, which Prisma reads and writes as midnight UTC. */
export function toDate(day: string): Date {
  return new Date(`${day}T00:00:00Z`);
}

export function toDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function addDays(day: string, days: number): string {
  const date = toDate(day);
  date.setUTCDate(date.getUTCDate() + days);
  return toDay(date);
}

/**
 * Whether the browser's date can be right. Time zones put it at most one day
 * either side of the date in UTC, so anything further is a wrong clock.
 */
export function isPlausibleToday(day: string, now = new Date()): boolean {
  const utcToday = toDay(now);
  return day >= addDays(utcToday, -1) && day <= addDays(utcToday, 1);
}
