import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { todayIn } from '../../jobs/job-dates';
import { JobsService } from '../../jobs/jobs.service';
import { UsersRepository } from '../../users/users.repository';
import { McpCaller, McpTool, ToolError, ToolResult } from '../tool';
import { jobId, orJobNotFound } from './existing-job';
import { jobFields } from './job-fields';
import { toJobSummary } from './job-summary';

// The API replaces people and ways to apply as whole lists, so an agent could
// wipe them by accident. The status has its own tool.
const changes = jobFields
  .omit({ status: true, applyMethods: true, people: true })
  .partial();
const { shape } = changes;

const input = changes.extend({
  jobId,
  skills: shape.skills.describe('Replaces the whole list'),
  description: shape.description.describe('Replaces the whole text'),
  notes: shape.notes.describe(
    "Replaces the whole text. To add to the user's notes, read them with get_job and send them back with the addition",
  ),
});

@Injectable()
export class UpdateJobTool implements McpTool<typeof input> {
  readonly name = 'update_job';
  readonly title = 'Edit a job';
  readonly description =
    "Change details of a saved job. Send only the fields to change; the rest stay as they are. It can't clear a field, or change contacts and ways to apply: the user does that in the app. Use change_status for the status.";
  readonly permission = 'jobs:write';
  readonly effect = 'overwrites';
  readonly input = input;

  constructor(
    private readonly jobs: JobsService,
    private readonly users: UsersRepository,
  ) {}

  async run(
    { user }: McpCaller,
    { jobId: id, ...fields }: z.output<typeof input>,
  ): Promise<ToolResult> {
    const sent = Object.entries(fields).filter(
      ([, value]) => value !== undefined,
    );
    if (!sent.length) {
      throw new ToolError('Nothing to change. Send at least one field.');
    }
    // Empty text has become null by now.
    const cleared = sent
      .filter(([, value]) => value === null || isEmptyList(value))
      .map(([name]) => name);
    if (cleared.length) {
      throw new ToolError(
        `Can't clear ${cleared.join(', ')} here. Leave it out, or ask the user to clear it in the app.`,
      );
    }

    const timeZone = await this.users.getTimezone(user.id);
    const today = todayIn(timeZone);
    const job = await orJobNotFound(
      this.jobs.update(user.id, id, { ...fields, today }),
    );
    return {
      outcome: 'edited',
      data: {
        message: `Saved. Changed: ${sent.map(([name]) => name).join(', ')}.`,
        job: toJobSummary(job, timeZone),
      },
      jobId: job.id,
    };
  }
}

const isEmptyList = (value: unknown) =>
  Array.isArray(value) && value.length === 0;
