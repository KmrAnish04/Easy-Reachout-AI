import {
  listJobsQuerySchema,
  type JobListItem,
  type JobStatus,
  type ListJobsQuery,
} from '@easy-reachout-ai/shared';

/**
 * What the jobs list shows. It lives in the page's address, so Back, reload and
 * bookmarks keep it. The names are the same as in the query of GET /jobs.
 */
export type JobFilters = Omit<ListJobsQuery, 'dueBy' | 'pageSize'>;

const fields = listJobsQuerySchema.shape;

/** Reads the address. A value that isn't valid is ignored. */
export function parseJobFilters(params: {
  get: (name: string) => string | null;
}): JobFilters {
  const read = <K extends keyof JobFilters>(name: K) => {
    const value = fields[name].safeParse(params.get(name) ?? undefined);
    return (
      value.success ? value.data : fields[name].parse(undefined)
    ) as JobFilters[K];
  };
  return {
    q: read('q'),
    status: read('status'),
    source: read('source'),
    workMode: read('workMode'),
    jobType: read('jobType'),
    applyMethod: read('applyMethod'),
    addedBy: read('addedBy'),
    sort: read('sort'),
    order: read('order'),
    page: read('page'),
  };
}

const DEFAULTS = parseJobFilters(new URLSearchParams());

/** The opposite of `parseJobFilters`. Leaves out what is not set. */
export function toJobQuery(filters: JobFilters): string {
  const params = new URLSearchParams();
  for (const [name, value] of Object.entries(filters)) {
    const text = String(value); // A list becomes "SAVED,APPLIED".
    if (text !== String(DEFAULTS[name as keyof JobFilters])) {
      params.set(name, text);
    }
  }
  return params.toString();
}

/** Clears the search and filters, but not the sorting. */
export const NO_FILTERS = {
  q: '',
  status: [],
  source: [],
  workMode: [],
  jobType: [],
  applyMethod: [],
  addedBy: [],
} satisfies Partial<JobFilters>;

export const hasFilters = (filters: JobFilters) =>
  Object.keys(NO_FILTERS).some(
    (name) => filters[name as keyof typeof NO_FILTERS].length > 0,
  );

/** A rejected or closed job needs no follow-up, even if it has a date. */
const OPEN_STATUSES: JobStatus[] = [
  'SAVED',
  'APPLIED',
  'INTERVIEWING',
  'OFFER',
];

/** The query for follow-ups due today or earlier, oldest first. */
export const toFollowUpsQuery = (today: string) =>
  new URLSearchParams({
    status: OPEN_STATUSES.join(','),
    dueBy: today,
    sort: 'nextStepDate',
    order: 'asc',
    pageSize: '100',
  }).toString();

export const isFollowUpDue = (
  { status, nextStepDate }: Pick<JobListItem, 'status' | 'nextStepDate'>,
  today: string,
) =>
  nextStepDate !== null &&
  nextStepDate <= today &&
  OPEN_STATUSES.includes(status);
