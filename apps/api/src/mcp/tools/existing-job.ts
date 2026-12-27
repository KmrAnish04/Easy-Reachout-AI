import { NotFoundException } from '@nestjs/common';
import { z } from 'zod';
import { ToolError } from '../tool';

export const jobId = z
  .string()
  .min(1)
  .max(100)
  .describe('The id from search_jobs or add_job');

/** Tells the agent what to do when the job isn't there. */
export async function orJobNotFound<T>(job: Promise<T>): Promise<T> {
  try {
    return await job;
  } catch (error) {
    if (error instanceof NotFoundException) {
      throw new ToolError('Job not found. Use search_jobs to find its id.');
    }
    throw error;
  }
}
