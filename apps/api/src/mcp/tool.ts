import { Permission } from '@easy-reachout-ai/shared';
import { z } from 'zod';
import { TokenAccess } from '../access-tokens/access-tokens.service';

/** Who is calling. It comes from the token, never from a tool's input. */
export interface McpCaller extends TokenAccess {
  /** The calling app, as it names itself. */
  userAgent: string | null;
}

export interface ToolResult {
  /** What happened in a word or two, such as "added". Saved with the call. */
  outcome: string;
  /** What the agent gets back. */
  data: Record<string, unknown>;
  jobId?: string;
}

export interface McpTool<Input extends z.AnyZodObject = z.AnyZodObject> {
  name: string;
  title: string;
  description: string;
  permission: Permission;
  /** Lets the agent's app ask the user before a tool that changes something. */
  effect: 'reads' | 'adds' | 'overwrites';
  input: Input;
  run(caller: McpCaller, input: z.output<Input>): Promise<ToolResult>;
}

/** Went wrong in a way the agent can fix, so it gets to see the message. */
export class ToolError extends Error {}
