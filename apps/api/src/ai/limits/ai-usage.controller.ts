import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import { AiUsage } from '@easy-reachout-ai/shared';
import { AuthenticatedRequest, JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { AiLimitsService } from './ai-limits.service';

@Controller('ai/usage')
@UseGuards(JwtAuthGuard)
export class AiUsageController {
  constructor(private readonly limits: AiLimitsService) {}

  @Get()
  get(@Req() req: AuthenticatedRequest): Promise<AiUsage> {
    return this.limits.getUsage(req.user.id);
  }
}
