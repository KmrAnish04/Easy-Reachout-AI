import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ListToolCallsQuery,
  listToolCallsQuerySchema,
  ToolCallListResponse,
} from '@easy-reachout-ai/shared';
import { AuthenticatedRequest, JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { ToolCallsRepository } from './tool-calls.repository';

/** What AI agents did, for the user. Needs the normal login. */
@Controller('tool-calls')
@UseGuards(JwtAuthGuard)
export class ToolCallsController {
  constructor(private readonly calls: ToolCallsRepository) {}

  @Get()
  async list(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(listToolCallsQuerySchema))
    { cursor }: ListToolCallsQuery,
  ): Promise<ToolCallListResponse> {
    const { calls, hasMore } = await this.calls.list(req.user.id, cursor);
    return {
      items: calls.map((call) => ({
        ...call,
        createdAt: call.createdAt.toISOString(),
      })),
      nextCursor: hasMore ? calls[calls.length - 1].id : null,
    };
  }
}
