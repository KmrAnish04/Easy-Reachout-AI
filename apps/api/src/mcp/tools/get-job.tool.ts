import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { JobsService } from '../../jobs/jobs.service';
import { McpCaller, McpTool, ToolResult } from '../tool';
import { jobId, orJobNotFound } from './existing-job';

const input = z.object({ jobId }).strict();

@Injectable()
export class GetJobTool implements McpTool<typeof input> {
  readonly name = 'get_job';
  readonly title = 'Open a job';
  readonly description =
    'Get everything saved about one job, with its description, notes, contacts, ways to apply and status history.';
  readonly permission = 'jobs:read';
  readonly effect = 'reads';
  readonly input = input;

  constructor(private readonly jobs: JobsService) {}

  async run(
    { user }: McpCaller,
    { jobId: id }: z.output<typeof input>,
  ): Promise<ToolResult> {
    const job = await orJobNotFound(this.jobs.get(user.id, id));
    return { outcome: 'opened', data: { job }, jobId: job.id };
  }
}
