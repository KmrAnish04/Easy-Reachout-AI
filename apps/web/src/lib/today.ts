/** The user's own calendar day as YYYY-MM-DD. `toISOString` would give UTC's. */
export function getToday(now = new Date()): string {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}
