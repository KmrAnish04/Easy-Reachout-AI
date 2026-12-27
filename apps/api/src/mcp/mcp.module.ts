import { Module } from '@nestjs/common';
import { AccessTokensModule } from '../access-tokens/access-tokens.module';
import { AuthModule } from '../auth/auth.module';
import { JobsModule } from '../jobs/jobs.module';
import { PrismaModule } from '../prisma/prisma.module';
import { UsersModule } from '../users/users.module';
import { McpServerFactory } from './mcp-server.factory';
import { McpController } from './mcp.controller';
import { ToolCallsCleaner } from './tool-calls/tool-calls.cleaner';
import { ToolCallsController } from './tool-calls/tool-calls.controller';
import { ToolCallsRepository } from './tool-calls/tool-calls.repository';
import { ToolRunner } from './tool-runner';
import { AddJobTool } from './tools/add-job.tool';
import { ChangeStatusTool } from './tools/change-status.tool';
import { GetJobTool } from './tools/get-job.tool';
import { SearchJobsTool } from './tools/search-jobs.tool';
import { UpdateJobTool } from './tools/update-job.tool';

@Module({
  imports: [
    PrismaModule,
    AuthModule,
    AccessTokensModule,
    JobsModule,
    UsersModule,
  ],
  controllers: [McpController, ToolCallsController],
  providers: [
    McpServerFactory,
    ToolRunner,
    SearchJobsTool,
    GetJobTool,
    AddJobTool,
    ChangeStatusTool,
    UpdateJobTool,
    ToolCallsRepository,
    ToolCallsCleaner,
  ],
})
export class McpModule {}
