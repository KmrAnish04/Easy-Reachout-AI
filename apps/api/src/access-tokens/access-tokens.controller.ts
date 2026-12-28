import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  AccessTokenResponse,
  CreateAccessTokenInput,
  createAccessTokenSchema,
  CreatedAccessTokenResponse,
} from '@easy-reachout-ai/shared';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { AccessTokensService } from './access-tokens.service';

/** Needs the normal login, so a token can't create or revoke tokens. */
@Controller('access-tokens')
@UseGuards(JwtAuthGuard)
export class AccessTokensController {
  constructor(private readonly tokens: AccessTokensService) {}

  @Get()
  list(@Req() req: AuthenticatedRequest): Promise<AccessTokenResponse[]> {
    return this.tokens.list(req.user.id);
  }

  @Post()
  @Header('Cache-Control', 'no-store')
  create(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createAccessTokenSchema))
    body: CreateAccessTokenInput,
  ): Promise<CreatedAccessTokenResponse> {
    return this.tokens.create(req.user.id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  revoke(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<void> {
    return this.tokens.revoke(req.user.id, id);
  }
}
