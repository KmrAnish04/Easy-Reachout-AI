import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createJobSchema } from '@easy-reachout-ai/shared';
import { z } from 'zod';
import { Environment } from '../../config/env.validation';
import { todayIn } from '../../jobs/job-dates';
import { JobsService } from '../../jobs/jobs.service';
import { UsersRepository } from '../../users/users.repository';
import { McpCaller, McpTool, ToolResult } from '../tool';
import { toJobSummary } from './job-summary';

// The same fields and limits as the web app's form.
const fields = createJobSchema.innerType().omit({ today: true });
const { shape } = fields;

const input = fields.extend({
  postUrl: shape.postUrl.describe(
    'Full link to the job post. Always give it if there is one: it is how the same job is recognised',
  ),
  source: shape.source.describe('Where the post was found'),
  salary: shape.salary.describe('As the post says it, such as "12-18 LPA"'),
  experienceMin: shape.experienceMin.describe('In years'),
  experienceMax: shape.experienceMax.describe('In years'),
  deadline: shape.deadline.describe('Last day to apply, as YYYY-MM-DD'),
  status: shape.status.describe(
    'APPLIED only if the user says they applied. Then the applied date and a follow-up are filled in',
  ),
  appliedDate: shape.appliedDate.describe('YYYY-MM-DD'),
  nextStepDate: shape.nextStepDate.describe('YYYY-MM-DD. Needs nextStep'),
  applyMethods: shape.applyMethods.describe('Ways to apply, best first'),
  people: shape.people.describe('Contacts for this job'),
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
  readonly readOnly = false;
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
    const today = todayIn(await this.users.getTimezone(user.id));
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
          existingJobs: result.jobs.map(toJobSummary),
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
        job: toJobSummary(result.job),
        link: `${this.config.get('FRONTEND_URL', { infer: true })}/jobs/${result.job.id}`,
      },
      jobId: result.job.id,
    };
  }
}
