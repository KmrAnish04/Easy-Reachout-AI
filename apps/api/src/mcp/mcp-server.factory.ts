import { Injectable } from '@nestjs/common';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { AnySchema } from '@modelcontextprotocol/sdk/server/zod-compat.js';
import { CallToolRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { McpCaller, McpTool } from './tool';
import { ToolRunner } from './tool-runner';
import { AddJobTool } from './tools/add-job.tool';
import { ChangeStatusTool } from './tools/change-status.tool';
import { GetJobTool } from './tools/get-job.tool';
import { SearchJobsTool } from './tools/search-jobs.tool';
import { UpdateJobTool } from './tools/update-job.tool';

@Injectable()
export class McpServerFactory {
  private readonly tools: McpTool[];

  constructor(
    private readonly runner: ToolRunner,
    searchJobs: SearchJobsTool,
    getJob: GetJobTool,
    addJob: AddJobTool,
    changeStatus: ChangeStatusTool,
    updateJob: UpdateJobTool,
  ) {
    this.tools = [searchJobs, getJob, addJob, changeStatus, updateJob];
  }

  /** A server for one request, which acts for one caller. */
  create(caller: McpCaller): McpServer {
    const server = new McpServer(
      { name: 'easy-reachout-ai', title: 'EasyReachOut AI', version: '1.0.0' },
      {
        capabilities: { tools: {} },
        instructions:
          "The user's job tracker: find, add and update the jobs they saved. Jobs can't be deleted here; the user does that in the app.",
      },
    );

    for (const tool of this.tools) {
      // The cast below stops TypeScript from comparing the schema types, which
      // are too deep for it.
      const registered = server.registerTool(
        tool.name,
        {
          title: tool.title,
          description: tool.description,
          inputSchema: tool.input as unknown as AnySchema,
          annotations: {
            readOnlyHint: tool.effect === 'reads',
            destructiveHint: tool.effect === 'overwrites',
            openWorldHint: false,
          },
        },
        // Never used: the handler below takes every call.
        () => ({ content: [] }),
      );
      // The agent only sees tools that its token may use.
      if (!caller.permissions.includes(tool.permission)) registered.disable();
    }

    // The SDK's own handler refuses bad input before our code runs, so those
    // calls would be missing from mcp_tool_calls.
    server.server.setRequestHandler(CallToolRequestSchema, ({ params }) =>
      this.runner.run(
        caller,
        params.name,
        this.tools.find(({ name }) => name === params.name),
        params.arguments ?? {},
      ),
    );
    return server;
  }
}
