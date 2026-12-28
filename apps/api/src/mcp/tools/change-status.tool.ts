import { Injectable } from '@nestjs/common';
import { jobStatusSchema } from '@easy-reachout-ai/shared';
import { z } from 'zod';
import { todayIn } from '../../jobs/job-dates';
import { JobsService } from '../../jobs/jobs.service';
import { UsersRepository } from '../../users/users.repository';
import { McpCaller, McpTool, ToolResult } from '../tool';
import { jobId, orJobNotFound } from './existing-job';
import { toJobSummary } from './job-summary';

const input = z.object({ jobId, status: jobStatusSchema }).strict();

@Injectable()
export class ChangeStatusTool implements McpTool<typeof input> {
  readonly name = 'change_status';
  readonly title = 'Change status';
  readonly description =
    'Move a job to another status, such as APPLIED once the user has applied. APPLIED also fills in the applied date and a follow-up if they are empty.';
  readonly permission = 'jobs:write';
  readonly effect = 'overwrites';
  readonly input = input;

  constructor(
    private readonly jobs: JobsService,
    private readonly users: UsersRepository,
  ) {}

  async run(
    { user }: McpCaller,
    { jobId: id, status }: z.output<typeof input>,
  ): Promise<ToolResult> {
    const timeZone = await this.users.getTimezone(user.id);
    const today = todayIn(timeZone);
    const job = await orJobNotFound(
      this.jobs.update(user.id, id, { status, today }),
    );
    return {
      outcome: job.status,
      data: { message: 'Saved.', job: toJobSummary(job, timeZone) },
      jobId: job.id,
    };
  }
}
