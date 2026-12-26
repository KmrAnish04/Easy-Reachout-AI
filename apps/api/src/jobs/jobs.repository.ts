import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { JobStatus, ListJobsQuery } from '@easy-reachout-ai/shared';
import { PrismaService } from '../prisma/prisma.service';
import { toDate } from './job-dates';

const inFormOrder = { orderBy: { position: 'asc' } } as const;

const fullJob = {
  applyMethods: inFormOrder,
  people: inFormOrder,
  statusChanges: { orderBy: [{ changedAt: 'asc' }, { id: 'asc' }] },
} satisfies Prisma.JobInclude;

const listItem = {
  id: true,
  title: true,
  company: true,
  location: true,
  workMode: true,
  jobType: true,
  source: true,
  status: true,
  deadline: true,
  appliedDate: true,
  nextStep: true,
  nextStepDate: true,
  createdAt: true,
  applyMethods: inFormOrder,
} satisfies Prisma.JobSelect;

export type FullJob = Prisma.JobGetPayload<{ include: typeof fullJob }>;
export type ListedJob = Prisma.JobGetPayload<{ select: typeof listItem }>;

/** The rows that belong to a job, in form order. */
export interface JobLists {
  applyMethods: Prisma.JobApplyMethodCreateWithoutJobInput[];
  people: Prisma.JobPersonCreateWithoutJobInput[];
}

export type NewJob = Omit<Prisma.JobUncheckedCreateInput, 'userId' | 'status'> &
  JobLists & { status: JobStatus };

/** Only what is set gets changed. A list that is set replaces the old one. */
export type JobChanges = Omit<
  Prisma.JobUncheckedUpdateInput,
  'status' | 'statusChanges' | keyof JobLists
> &
  Partial<JobLists> & { status: JobStatus };

/** Every query is limited to the user's own jobs. */
@Injectable()
export class JobsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findForUser(userId: string, id: string): Promise<FullJob | null> {
    return this.prisma.job.findFirst({
      where: { id, userId },
      include: fullJob,
    });
  }

  async list(
    userId: string,
    query: ListJobsQuery,
  ): Promise<{ jobs: ListedJob[]; total: number }> {
    const where = toWhere(userId, query);
    const [jobs, total] = await this.prisma.$transaction([
      this.prisma.job.findMany({
        where,
        select: listItem,
        // The id keeps pages stable when jobs tie.
        orderBy: [toOrderBy(query), { id: query.order }],
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
      }),
      this.prisma.job.count({ where }),
    ]);
    return { jobs, total };
  }

  create(
    userId: string,
    { applyMethods, people, ...fields }: NewJob,
  ): Promise<FullJob> {
    return this.prisma.job.create({
      data: {
        ...fields,
        userId,
        applyMethods: { create: applyMethods },
        people: { create: people },
        statusChanges: { create: { toStatus: fields.status } },
      },
      include: fullJob,
    });
  }

  /**
   * Returns null if the user has no such job. The job is locked while it's read
   * and saved, so two clicks at once can't add the same status change twice.
   */
  update(
    userId: string,
    id: string,
    toChanges: (current: FullJob) => JobChanges,
  ): Promise<FullJob | null> {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT 1 FROM "jobs"
        WHERE "id" = ${id} AND "user_id" = ${userId}
        FOR UPDATE`;
      const current = await tx.job.findFirst({
        where: { id, userId },
        include: fullJob,
      });
      if (!current) return null;

      const { applyMethods, people, ...fields } = toChanges(current);
      return tx.job.update({
        where: { id },
        data: {
          ...fields,
          ...(applyMethods && {
            applyMethods: { deleteMany: {}, create: applyMethods },
          }),
          ...(people && { people: { deleteMany: {}, create: people } }),
          ...(current.status !== fields.status && {
            statusChanges: {
              create: { fromStatus: current.status, toStatus: fields.status },
            },
          }),
        },
        include: fullJob,
      });
    });
  }

  async deleteForUser(userId: string, id: string): Promise<boolean> {
    const { count } = await this.prisma.job.deleteMany({
      where: { id, userId },
    });
    return count > 0;
  }
}

function toWhere(userId: string, query: ListJobsQuery): Prisma.JobWhereInput {
  const { status, source, workMode, jobType, applyMethod, dueBy } = query;
  const words = query.q.split(/\s+/).filter(Boolean);
  return {
    userId,
    ...(status.length && { status: { in: status } }),
    ...(source.length && { source: { in: source } }),
    ...(workMode.length && { workMode: { in: workMode } }),
    ...(jobType.length && { jobType: { in: jobType } }),
    ...(applyMethod.length && {
      applyMethods: { some: { type: { in: applyMethod } } },
    }),
    ...(dueBy && { nextStepDate: { lte: toDate(dueBy) } }),
    AND: words.map((word) => {
      // Prisma leaves LIKE's wildcards in, so "100%" would match "1000".
      const contains = word.replace(/[\\%_]/g, '\\$&');
      const match = { contains, mode: 'insensitive' } as const;
      return {
        OR: [{ title: match }, { company: match }, { location: match }],
      };
    }),
  };
}

function toOrderBy({
  sort,
  order,
}: ListJobsQuery): Prisma.JobOrderByWithRelationInput {
  switch (sort) {
    case 'createdAt':
    case 'title':
    case 'status':
      return { [sort]: order };
    default:
      // Jobs without a value go last in both directions.
      return { [sort]: { sort: order, nulls: 'last' } };
  }
}
