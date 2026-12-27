import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createJobSchema } from '@easy-reachout-ai/shared';
import { z } from 'zod';
import { Environment } from '../../config/env.validation';
import { todayIn } from '../../jobs/job-dates';
import { JobsService } from '../../jobs/jobs.service';
import { UsersRepository } from '../../users/users.repository';
import { McpCaller, McpTool, ToolResult } from '../tool';
import { jobFields } from './job-fields';
import { toJobSummary } from './job-summary';

const input = jobFields.extend({
  confirmedDifferentJob: z
    .boolean()
    .default(false)
    .describe(
      'Leave out at first. Send true only after a possible_duplicate answer, once it is clear that this is a different job',
    ),
});

@Injectable()
export class AddJobTool implements McpTool<typeof input> {
  readonly name = 'add_job';
  readonly title = 'Add a job';
  readonly description =
    "Save a job to the user's job tracker. Only the title is required; fill in what the post says and never guess. It checks for duplicates itself: a job with the same link is returned instead of saved again, and one with the same title and company is not saved until you confirm.";
  readonly permission = 'jobs:write';
  readonly effect = 'adds';
  readonly input = input;

  constructor(
    private readonly jobs: JobsService,
    private readonly users: UsersRepository,
    private readonly config: ConfigService<Environment, true>,
  ) {}

  async run(
    { user }: McpCaller,
    { confirmedDifferentJob, ...job }: z.output<typeof input>,
  ): Promise<ToolResult> {
    const timeZone = await this.users.getTimezone(user.id);
    const today = todayIn(timeZone);
    const result = await this.jobs.createByAgent(
      user.id,
      // Also checks the rules that involve two fields.
      createJobSchema.parse({ ...job, today }),
      confirmedDifferentJob,
    );
    const { outcome } = result;

    if (outcome === 'possible_duplicate') {
      return {
        outcome,
        data: {
          outcome,
          message:
            'Not saved. The user already has a job with this title and company. If you can’t tell whether it is the same one, ask the user. To save it as a different job, call add_job again with confirmedDifferentJob: true.',
          existingJobs: result.jobs.map((found) =>
            toJobSummary(found, timeZone),
          ),
        },
      };
    }
    return {
      outcome,
      data: {
        outcome,
        message:
          outcome === 'added'
            ? 'Saved.'
            : 'Nothing new was saved: the user already has this job, with the same link.',
        job: toJobSummary(result.job, timeZone),
        link: `${this.config.get('FRONTEND_URL', { infer: true })}/jobs/${result.job.id}`,
      },
      jobId: result.job.id,
    };
  }
}
