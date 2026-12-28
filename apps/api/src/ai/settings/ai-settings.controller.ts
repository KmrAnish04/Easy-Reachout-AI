import { Body, Controller, Get, Put, Req, UseGuards } from '@nestjs/common';
import { AiSettings, aiSettingsSchema } from '@easy-reachout-ai/shared';
import { AuthenticatedRequest, JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AiSettingsService } from './ai-settings.service';

@Controller('ai/settings')
@UseGuards(JwtAuthGuard)
export class AiSettingsController {
  constructor(private readonly settings: AiSettingsService) {}

  @Get()
  get(@Req() req: AuthenticatedRequest): Promise<AiSettings> {
    return this.settings.get(req.user.id);
  }

  @Put()
  update(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(aiSettingsSchema)) body: AiSettings,
  ): Promise<AiSettings> {
    return this.settings.update(req.user.id, body);
  }
}
