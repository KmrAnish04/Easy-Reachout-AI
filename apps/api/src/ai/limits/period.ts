/** The month a call is charged to, as YYYY-MM. Months and days are in UTC. */
export function periodOf(date: Date): string {
  return date.toISOString().slice(0, 7);
}

export function startOfDay(date: Date): Date {
  return new Date(date.toISOString().slice(0, 10));
}
