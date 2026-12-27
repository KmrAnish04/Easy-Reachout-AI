const format = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** A calendar day (YYYY-MM-DD) as "28 Dec 2026". */
export const formatDay = (day: string) =>
  // Without a time zone, this is midnight where the user is.
  format.format(new Date(`${day}T00:00:00`));

/** The user's own day for a moment in time, as "28 Dec 2026". */
export const formatTime = (time: string) => format.format(new Date(time));

const formatWithClock = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
});

/** A moment in time as "28 Dec 2026, 14:05". */
export const formatDateTime = (time: string) =>
  formatWithClock.format(new Date(time));
