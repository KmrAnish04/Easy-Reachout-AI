const MAX_TEXT = 200;
const MAX_ITEMS = 20;

/**
 * The only input that is saved. Anything else could hold notes, descriptions or
 * contact details, so a new field stays out until it's added here.
 */
const SAVED_FIELDS = [
  // search_jobs
  'query',
  'dueBy',
  'sort',
  'order',
  'page',
  'pageSize',
  // one job
  'jobId',
  'title',
  'company',
  'location',
  'workMode',
  'jobType',
  'experienceMin',
  'experienceMax',
  'salary',
  'skills',
  'deadline',
  'postUrl',
  'source',
  'status',
  'appliedDate',
  'nextStepDate',
  'confirmedDifferentJob',
];

type Loggable = string | number | boolean | null;

/** Text that is safe to save: shortened, and without access tokens. */
export function toLoggableText(text: string, max = MAX_TEXT): string {
  const clean = text
    // Postgres can't store these: a null character, or half an emoji.
    .replace(/[\0\p{Cs}]/gu, '')
    .replace(/ero_[\w-]{20,}/g, '[token]');
  const characters = Array.from(clean);
  return characters.length > max
    ? `${characters.slice(0, max - 1).join('')}…`
    : clean;
}

/** Input can be anything here: calls with invalid input are saved too. */
export function toLoggableInput(
  input: Record<string, unknown>,
): Record<string, Loggable | Loggable[]> {
  const saved: Record<string, Loggable | Loggable[]> = {};
  for (const field of SAVED_FIELDS) {
    const value = input[field];
    if (Array.isArray(value)) {
      saved[field] = value.slice(0, MAX_ITEMS).filter(isLoggable).map(shorten);
    } else if (isLoggable(value)) {
      saved[field] = shorten(value);
    }
  }
  return saved;
}

function isLoggable(value: unknown): value is Loggable {
  return (
    value === null || ['string', 'number', 'boolean'].includes(typeof value)
  );
}

function shorten(value: Loggable): Loggable {
  return typeof value === 'string' ? toLoggableText(value) : value;
}
