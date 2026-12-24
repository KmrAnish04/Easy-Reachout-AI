import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { Request } from 'express';
import {
  AiCredentialResponse,
  CreateAiCredentialInput,
  createAiCredentialSchema,
} from '@easy-reachout-ai/shared';
import { JwtAuthGuard } from '../../auth/jwt-auth.guard';
import { ValidatedUser } from '../../auth/jwt.strategy';
import { ZodValidationPipe } from '../../common/zod-validation.pipe';
import { AiCredentialsService } from './ai-credentials.service';
import { KeyCheckThrottlerGuard } from './key-check-throttler.guard';

interface AuthenticatedRequest extends Request {
  user: ValidatedUser;
}

@Controller('ai/credentials')
@UseGuards(JwtAuthGuard)
export class AiCredentialsController {
  constructor(private readonly credentials: AiCredentialsService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest): Promise<AiCredentialResponse[]> {
    return this.credentials.list(req.user.id);
  }

  @Post()
  @UseGuards(KeyCheckThrottlerGuard)
  create(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createAiCredentialSchema))
    body: CreateAiCredentialInput,
  ): Promise<AiCredentialResponse> {
    return this.credentials.create(req.user.id, body);
  }

  @Post(':id/verify')
  @HttpCode(HttpStatus.OK)
  @UseGuards(KeyCheckThrottlerGuard)
  verify(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<AiCredentialResponse> {
    return this.credentials.verify(req.user.id, id);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<void> {
    return this.credentials.remove(req.user.id, id);
  }
}
