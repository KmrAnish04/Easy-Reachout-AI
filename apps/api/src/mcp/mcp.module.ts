import { Module } from '@nestjs/common';
import { AccessTokensModule } from '../access-tokens/access-tokens.module';
import { JobsModule } from '../jobs/jobs.module';
import { PrismaModule } from '../prisma/prisma.module';
import { UsersModule } from '../users/users.module';
import { McpServerFactory } from './mcp-server.factory';
import { McpController } from './mcp.controller';
import { ToolCallsCleaner } from './tool-calls/tool-calls.cleaner';
import { ToolCallsRepository } from './tool-calls/tool-calls.repository';
import { ToolRunner } from './tool-runner';
import { AddJobTool } from './tools/add-job.tool';
import { SearchJobsTool } from './tools/search-jobs.tool';

@Module({
  imports: [PrismaModule, AccessTokensModule, JobsModule, UsersModule],
  controllers: [McpController],
  providers: [
    McpServerFactory,
    ToolRunner,
    SearchJobsTool,
    AddJobTool,
    ToolCallsRepository,
    ToolCallsCleaner,
  ],
})
export class McpModule {}
