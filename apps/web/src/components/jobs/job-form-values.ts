import type {
  JobApplyMethodType,
  JobFormInput,
  JobPersonRole,
  JobResponse,
  JobSource,
  JobStatus,
  JobType,
  JobWorkMode,
} from '@easy-reachout-ai/shared';

/** `key` tells rows apart on screen and is never sent. */
export interface ApplyMethodRow {
  key: number;
  type: JobApplyMethodType;
  value: string;
  note: string;
}

export interface PersonRow {
  key: number;
  name: string;
  role: JobPersonRole;
  email: string;
  phone: string;
  profileUrl: string;
}

/** What the inputs hold: text, with '' for anything not filled in. */
export interface JobFormValues {
  title: string;
  company: string;
  location: string;
  workMode: JobWorkMode | '';
  jobType: JobType | '';
  experienceMin: string;
  experienceMax: string;
  salary: string;
  skills: string[];
  deadline: string;
  postUrl: string;
  source: JobSource | '';
  description: string;
  status: JobStatus;
  appliedDate: string;
  nextStep: string;
  nextStepDate: string;
  notes: string;
  applyMethods: ApplyMethodRow[];
  people: PersonRow[];
}

/** Error messages by path, such as `title` or `people.0.email`. */
export type JobFormErrors = Record<string, string>;

let lastKey = 0;

export const newApplyMethod = (): ApplyMethodRow => ({
  key: ++lastKey,
  type: 'LINK',
  value: '',
  note: '',
});

export const newPerson = (): PersonRow => ({
  key: ++lastKey,
  name: '',
  role: 'RECRUITER',
  email: '',
  phone: '',
  profileUrl: '',
});

export function toFormValues(job?: JobResponse): JobFormValues {
  return {
    title: job?.title ?? '',
    company: job?.company ?? '',
    location: job?.location ?? '',
    workMode: job?.workMode ?? '',
    jobType: job?.jobType ?? '',
    experienceMin: job?.experienceMin?.toString() ?? '',
    experienceMax: job?.experienceMax?.toString() ?? '',
    salary: job?.salary ?? '',
    skills: job?.skills ?? [],
    deadline: job?.deadline ?? '',
    postUrl: job?.postUrl ?? '',
    source: job?.source ?? '',
    description: job?.description ?? '',
    status: job?.status ?? 'SAVED',
    appliedDate: job?.appliedDate ?? '',
    nextStep: job?.nextStep ?? '',
    nextStepDate: job?.nextStepDate ?? '',
    notes: job?.notes ?? '',
    applyMethods: (job?.applyMethods ?? []).map(({ type, value, note }) => ({
      ...newApplyMethod(),
      type,
      value,
      note: note ?? '',
    })),
    people: (job?.people ?? []).map((person) => ({
      ...newPerson(),
      name: person.name,
      role: person.role,
      email: person.email ?? '',
      phone: person.phone ?? '',
      profileUrl: person.profileUrl ?? '',
    })),
  };
}

/** For `jobFormSchema`, which turns '' into null. */
export function toJobInput(values: JobFormValues) {
  return {
    ...values,
    workMode: values.workMode || null,
    jobType: values.jobType || null,
    source: values.source || null,
    experienceMin: toYears(values.experienceMin),
    experienceMax: toYears(values.experienceMax),
    applyMethods: values.applyMethods.map(({ type, value, note }) => ({
      type,
      value,
      note,
    })),
    people: values.people.map(({ name, role, email, phone, profileUrl }) => ({
      name,
      role,
      email,
      phone,
      profileUrl,
    })),
  } satisfies JobFormInput;
}

/**
 * The fields that differ between two sets of values. Sending only these keeps
 * changes made to the job in another tab since it was opened here.
 */
export function changedFields(
  before: JobFormValues,
  after: JobFormValues,
): Set<string> {
  const old = toJobInput(before);
  return new Set(
    Object.entries(toJobInput(after))
      .filter(
        ([name, value]) =>
          JSON.stringify(value) !==
          JSON.stringify(old[name as keyof typeof old]),
      )
      .map(([name]) => name),
  );
}

function toYears(text: string): number | null {
  const years = text.trim();
  if (!years) return null;
  // NaN makes the schema ask for whole years.
  return /^\d+$/.test(years) ? Number(years) : NaN;
}
