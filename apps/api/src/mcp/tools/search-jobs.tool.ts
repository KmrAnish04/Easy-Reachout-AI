import { Injectable } from '@nestjs/common';
import {
  dateOnlySchema,
  jobSortSchema,
  jobSourceSchema,
  jobStatusSchema,
  jobTypeSchema,
  jobWorkModeSchema,
  listJobsQuerySchema,
} from '@easy-reachout-ai/shared';
import { z } from 'zod';
import { JobsService } from '../../jobs/jobs.service';
import { UsersRepository } from '../../users/users.repository';
import { McpCaller, McpTool, ToolResult } from '../tool';
import { toJobSummary } from './job-summary';

const input = z
  .object({
    query: z
      .string()
      .max(100)
      .optional()
      .describe('Every word must appear in the title, company or location'),
    status: z.array(jobStatusSchema).max(20).optional(),
    source: z.array(jobSourceSchema).max(20).optional(),
    workMode: z.array(jobWorkModeSchema).max(20).optional(),
    jobType: z.array(jobTypeSchema).max(20).optional(),
    dueBy: dateOnlySchema
      .optional()
      .describe('Only jobs whose next step is on or before this YYYY-MM-DD'),
    sort: jobSortSchema.optional().describe('Default: createdAt'),
    order: z.enum(['asc', 'desc']).optional().describe('Default: desc'),
    page: z.number().int().min(1).max(10_000).optional(),
    pageSize: z
      .number()
      .int()
      .min(1)
      .max(50)
      .optional()
      .describe('Default: 20'),
  })
  .strict();

@Injectable()
export class SearchJobsTool implements McpTool<typeof input> {
  readonly name = 'search_jobs';
  readonly title = 'Search jobs';
  readonly description =
    "Search the jobs saved in the user's job tracker. Returns a short summary of each job, one page at a time. Without filters it lists the newest first.";
  readonly permission = 'jobs:read';
  readonly effect = 'reads';
  readonly input = input;

  constructor(
    private readonly jobs: JobsService,
    private readonly users: UsersRepository,
  ) {}

  async run(
    { user }: McpCaller,
    { query, ...filters }: z.output<typeof input>,
  ): Promise<ToolResult> {
    const { items, total, page, pageSize } = await this.jobs.list(
      user.id,
      listJobsQuerySchema.parse({ q: query, ...filters }),
    );
    const timeZone = await this.users.getTimezone(user.id);
    return {
      outcome: `found ${total}`,
      data: {
        jobs: items.map((job) => toJobSummary(job, timeZone)),
        total,
        page,
        pages: Math.ceil(total / pageSize),
      },
    };
  }
}
