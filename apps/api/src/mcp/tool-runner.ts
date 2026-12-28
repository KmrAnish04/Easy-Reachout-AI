import { randomUUID } from 'crypto';
import { HttpException, Injectable, Logger } from '@nestjs/common';
import { CallToolResult } from '@modelcontextprotocol/sdk/types.js';
import { ZodError, ZodIssue } from 'zod';
import { McpCaller, McpTool, ToolError, ToolResult } from './tool';
import { toLoggableInput, toLoggableText } from './tool-calls/to-loggable';
import { ToolCallsRepository } from './tool-calls/tool-calls.repository';

/** Runs a tool and saves the call, whether it worked or not. */
@Injectable()
export class ToolRunner {
  private readonly logger = new Logger(ToolRunner.name);

  constructor(private readonly calls: ToolCallsRepository) {}

  /** `tool` is undefined if the agent asked for one that doesn't exist. */
  async run(
    caller: McpCaller,
    name: string,
    tool: McpTool | undefined,
    input: Record<string, unknown>,
  ): Promise<CallToolResult> {
    const requestId = randomUUID();
    const startedAt = Date.now();

    let result: ToolResult | undefined;
    let error: string | undefined;
    let savedError: string | undefined;
    try {
      result = await runTool(caller, name, tool, input);
    } catch (thrown) {
      error = messageForAgent(thrown);
      if (error === undefined) {
        this.logger.error(`Tool call ${requestId} failed`, thrown);
        error = 'Something went wrong on the server. Try again later.';
      }
      savedError =
        thrown instanceof ZodError
          ? describeIssues(thrown, withoutInput)
          : error;
    }

    try {
      await this.calls.save({
        requestId,
        userId: caller.user.id,
        tokenId: caller.tokenId,
        tool: toLoggableText(name, 100),
        userAgent: caller.userAgent && toLoggableText(caller.userAgent),
        input: toLoggableInput(input),
        result: result?.outcome ?? 'failed',
        error: savedError && toLoggableText(savedError, 500),
        jobId: result?.jobId,
        durationMs: Date.now() - startedAt,
      });
    } catch (thrown) {
      // The tool has already run, so an error here would make the agent retry.
      this.logger.error(`Tool call ${requestId} wasn't saved`, thrown);
    }

    return {
      content: [
        {
          type: 'text',
          text: JSON.stringify(
            { requestId, ...(result?.data ?? { error }) },
            // Empty fields only cost the agent tokens.
            (_key, value: unknown) => (value === null ? undefined : value),
          ),
        },
      ],
      ...(!result && { isError: true }),
    };
  }
}

async function runTool(
  caller: McpCaller,
  name: string,
  tool: McpTool | undefined,
  input: Record<string, unknown>,
): Promise<ToolResult> {
  if (!tool) throw new ToolError(`There is no tool called ${name}`);
  if (!caller.permissions.includes(tool.permission)) {
    throw new ToolError(
      `This access token can't use ${name}: it needs the ${tool.permission} permission. Ask the user to create a token that has it.`,
    );
  }
  return tool.run(caller, tool.input.parse(input));
}

/** Undefined for an unexpected error, whose details stay on the server. */
function messageForAgent(error: unknown): string | undefined {
  if (error instanceof ToolError) return error.message;
  if (error instanceof ZodError) {
    return describeIssues(error, ({ message }) => message);
  }
  if (error instanceof HttpException && error.getStatus() < 500) {
    const response = error.getResponse() as { message?: string | string[] };
    return [response.message ?? error.message].flat().join('; ');
  }
  return undefined;
}

function describeIssues(
  { issues }: ZodError,
  describe: (issue: ZodIssue) => string,
): string {
  return issues
    .map((issue) =>
      issue.path.length
        ? `${issue.path.join('.')}: ${describe(issue)}`
        : describe(issue),
    )
    .join('; ');
}

/** For the history: these two messages repeat input, which can be private. */
function withoutInput({ code, message }: ZodIssue): string {
  if (code === 'invalid_enum_value') return 'Not one of the allowed values';
  if (code === 'unrecognized_keys') return 'Has fields this tool does not take';
  return message;
}
