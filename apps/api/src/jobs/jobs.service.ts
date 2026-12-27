import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  CreateJobInput,
  findJobIssues,
  JobListItem,
  JobListResponse,
  JobResponse,
  ListJobsQuery,
  UpdateJobInput,
} from '@easy-reachout-ai/shared';
import { withAppliedDefaults } from './applied-defaults';
import { isPlausibleToday, toDate, toDay } from './job-dates';
import {
  FullJob,
  JobChanges,
  JobsRepository,
  ListedJob,
  NewJob,
} from './jobs.repository';

/** Only a job that was added is new; the others were there already. */
export type AgentAddResult =
  | { outcome: 'added' | 'already_saved'; job: JobListItem }
  | { outcome: 'possible_duplicate'; jobs: JobListItem[] };

@Injectable()
export class JobsService {
  constructor(private readonly jobs: JobsRepository) {}

  async list(userId: string, query: ListJobsQuery): Promise<JobListResponse> {
    const { jobs, total } = await this.jobs.list(userId, query);
    return {
      items: jobs.map(toListItem),
      total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async get(userId: string, id: string): Promise<JobResponse> {
    return toResponse(orNotFound(await this.jobs.findForUser(userId, id)));
  }

  async create(userId: string, input: CreateJobInput): Promise<JobResponse> {
    return toResponse(await this.jobs.create(userId, toNewJob(input)));
  }

  /** For AI agents, which can't tell by themselves that a job is saved. */
  async createByAgent(
    userId: string,
    input: CreateJobInput,
    allowPossibleDuplicate: boolean,
  ): Promise<AgentAddResult> {
    const result = await this.jobs.createUnlessDuplicate(
      userId,
      { ...toNewJob(input), addedBy: 'AGENT' },
      allowPossibleDuplicate,
    );
    return result.outcome === 'possible_duplicate'
      ? { outcome: result.outcome, jobs: result.jobs.map(toListItem) }
      : { outcome: result.outcome, job: toListItem(result.job) };
  }

  /** Changes only the fields that were sent. */
  async update(
    userId: string,
    id: string,
    input: UpdateJobInput,
  ): Promise<JobResponse> {
    checkToday(input.today);
    const job = await this.jobs.update(userId, id, (current) =>
      toChanges(current, input),
    );
    return toResponse(orNotFound(job));
  }

  async remove(userId: string, id: string): Promise<void> {
    const deleted = await this.jobs.deleteForUser(userId, id);
    if (!deleted) throw new NotFoundException('Job not found');
  }
}

function checkToday(today: string): void {
  if (!isPlausibleToday(today)) {
    throw new BadRequestException(
      "Your device's date looks wrong. Check it and try again.",
    );
  }
}

function toNewJob({ today, ...input }: CreateJobInput): NewJob {
  checkToday(today);
  const job = withAppliedDefaults(input, null, today);
  return {
    ...job,
    deadline: job.deadline && toDate(job.deadline),
    appliedDate: job.appliedDate && toDate(job.appliedDate),
    nextStepDate: job.nextStepDate && toDate(job.nextStepDate),
    applyMethods: inOrder(job.applyMethods),
    people: inOrder(job.people),
  };
}

function orNotFound(job: FullJob | null): FullJob {
  // The same answer for another user's job as for a missing one.
  if (!job) throw new NotFoundException('Job not found');
  return job;
}

function toChanges(
  current: FullJob,
  { today, ...input }: UpdateJobInput,
): JobChanges {
  const saved = toResponse(current);
  const job = withAppliedDefaults(
    { ...saved, ...input },
    current.status,
    today,
  );

  // An edit can be fine alone but not with what is saved, such as a new
  // minimum above the saved maximum.
  const issues = findJobIssues(job);
  if (issues.length) {
    throw new BadRequestException(
      issues.map(({ field, message }) => `${field}: ${message}`),
    );
  }

  const { applyMethods, people, deadline, ...fields } = input;
  return {
    ...fields,
    status: job.status,
    appliedDate: job.appliedDate && toDate(job.appliedDate),
    nextStep: job.nextStep,
    nextStepDate: job.nextStepDate && toDate(job.nextStepDate),
    ...(deadline !== undefined && { deadline: deadline && toDate(deadline) }),
    ...(applyMethods && { applyMethods: inOrder(applyMethods) }),
    ...(people && { people: inOrder(people) }),
  };
}

function inOrder<T>(rows: T[]): (T & { position: number })[] {
  return rows.map((row, position) => ({ ...row, position }));
}

function toListItem(job: ListedJob): JobListItem {
  return {
    id: job.id,
    title: job.title,
    company: job.company,
    location: job.location,
    workMode: job.workMode,
    jobType: job.jobType,
    source: job.source,
    status: job.status,
    deadline: job.deadline && toDay(job.deadline),
    appliedDate: job.appliedDate && toDay(job.appliedDate),
    nextStep: job.nextStep,
    nextStepDate: job.nextStepDate && toDay(job.nextStepDate),
    applyMethods: job.applyMethods.map(({ type, value, note }) => ({
      type,
      value,
      note,
    })),
    addedBy: job.addedBy,
    createdAt: job.createdAt.toISOString(),
  };
}

function toResponse(job: FullJob): JobResponse {
  return {
    ...toListItem(job),
    experienceMin: job.experienceMin,
    experienceMax: job.experienceMax,
    salary: job.salary,
    skills: job.skills,
    postUrl: job.postUrl,
    description: job.description,
    notes: job.notes,
    people: job.people.map(({ name, role, email, phone, profileUrl }) => ({
      name,
      role,
      email,
      phone,
      profileUrl,
    })),
    statusChanges: job.statusChanges.map((change) => ({
      fromStatus: change.fromStatus,
      toStatus: change.toStatus,
      changedAt: change.changedAt.toISOString(),
    })),
    updatedAt: job.updatedAt.toISOString(),
  };
}
