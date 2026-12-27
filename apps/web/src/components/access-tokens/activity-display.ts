import type { JobStatus } from '@easy-reachout-ai/shared';
import { JOB_STATUS_DISPLAY } from '@/lib/job-display';

const TOOL_LABELS = new Map([
  ['search_jobs', 'Search jobs'],
  ['get_job', 'Open a job'],
  ['add_job', 'Add a job'],
  ['change_status', 'Change status'],
  ['update_job', 'Edit a job'],
]);

type Variant = (typeof JOB_STATUS_DISPLAY)[JobStatus]['variant'];

const RESULTS = new Map<string, { label: string; variant: Variant }>([
  ['added', { label: 'Added', variant: 'success' }],
  ['already_saved', { label: 'Already saved', variant: 'secondary' }],
  ['possible_duplicate', { label: 'Possible duplicate', variant: 'warning' }],
  ['opened', { label: 'Opened', variant: 'secondary' }],
  ['edited', { label: 'Edited', variant: 'success' }],
  ['failed', { label: 'Failed', variant: 'destructive' }],
  // change_status gives the new status.
  ...Object.entries(JOB_STATUS_DISPLAY),
]);

/** An agent can ask for a tool that doesn't exist, so any name can come. */
export const describeTool = (tool: string) => TOOL_LABELS.get(tool) ?? tool;

export function describeResult(result: string): {
  label: string;
  variant: Variant;
} {
  const found = /^found (\d+)$/.exec(result);
  if (found) return { label: `${found[1]} found`, variant: 'secondary' };
  return RESULTS.get(result) ?? { label: result, variant: 'secondary' };
}
