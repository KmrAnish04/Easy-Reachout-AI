import { JobListItem } from '@easy-reachout-ai/shared';
import { withoutNulls } from '../tool';

/** A job in a few lines, without the ways to apply. */
export function toJobSummary({
  applyMethods: _applyMethods,
  createdAt,
  ...job
}: JobListItem) {
  return withoutNulls({ ...job, addedOn: createdAt.slice(0, 10) });
}
