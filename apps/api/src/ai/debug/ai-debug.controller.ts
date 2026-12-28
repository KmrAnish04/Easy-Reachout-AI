import {
  Body,
  Controller,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  UseFilters,
  UseGuards,
} from '@nestjs/common';
import { z } from 'zod';
import { AuthenticatedRequest, JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AiErrorFilter } from '../gateway/ai-error.filter';
import { AiGateway } from '../gateway/ai-gateway';
import { DevOnlyGuard } from './dev-only.guard';

// Not in packages/shared: the web app doesn't use this route.
const pingSchema = z
  .object({ tier: z.enum(['FAST', 'SMART']).default('FAST') })
  .strict()
  .default({});
type PingInput = z.infer<typeof pingSchema>;

/** Tries out the signed-in user's AI settings with a real, tiny call. */
@Controller('ai/debug')
@UseGuards(DevOnlyGuard, JwtAuthGuard)
@UseFilters(AiErrorFilter)
export class AiDebugController {
  constructor(private readonly gateway: AiGateway) {}

  @Post('ping')
  @HttpCode(HttpStatus.OK)
  async ping(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(pingSchema)) { tier }: PingInput,
  ): Promise<{ reply: string }> {
    const reply = await this.gateway.invoke({
      userId: req.user.id,
      purpose: 'debug_ping',
      tier,
      messages: [['user', 'Reply with: ok']],
      maxOutputTokens: 2000,
    });
    return { reply };
  }
}
