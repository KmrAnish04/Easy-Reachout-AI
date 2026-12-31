import { Body, Controller, Get, Patch, Req, UseGuards } from '@nestjs/common';
import {
  ProfileFactChanges,
  ProfileFacts,
  updateProfileFactSchemas,
} from '@easy-reachout-ai/shared';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ProfileFactsService } from './profile-facts.service';

/** The profile sections that hold single facts. */
@Controller('profile')
@UseGuards(JwtAuthGuard)
export class ProfileFactsController {
  constructor(private readonly facts: ProfileFactsService) {}

  @Get('contact')
  getContact(
    @Req() req: AuthenticatedRequest,
  ): Promise<ProfileFacts['contact']> {
    return this.facts.getContact(req.user.id);
  }

  @Patch('contact')
  updateContact(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(updateProfileFactSchemas.contact))
    body: ProfileFactChanges['contact'],
  ): Promise<ProfileFacts['contact']> {
    return this.facts.updateContact(req.user.id, body);
  }

  @Get('summary')
  getSummary(
    @Req() req: AuthenticatedRequest,
  ): Promise<ProfileFacts['summary']> {
    return this.facts.getSummary(req.user.id);
  }

  @Patch('summary')
  updateSummary(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(updateProfileFactSchemas.summary))
    body: ProfileFactChanges['summary'],
  ): Promise<ProfileFacts['summary']> {
    return this.facts.updateSummary(req.user.id, body);
  }

  @Get('preferences')
  getPreferences(
    @Req() req: AuthenticatedRequest,
  ): Promise<ProfileFacts['preferences']> {
    return this.facts.getPreferences(req.user.id);
  }

  @Patch('preferences')
  updatePreferences(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(updateProfileFactSchemas.preferences))
    body: ProfileFactChanges['preferences'],
  ): Promise<ProfileFacts['preferences']> {
    return this.facts.updatePreferences(req.user.id, body);
  }

  @Get('screening')
  getScreening(
    @Req() req: AuthenticatedRequest,
  ): Promise<ProfileFacts['screening']> {
    return this.facts.getScreening(req.user.id);
  }

  @Patch('screening')
  updateScreening(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(updateProfileFactSchemas.screening))
    body: ProfileFactChanges['screening'],
  ): Promise<ProfileFacts['screening']> {
    return this.facts.updateScreening(req.user.id, body);
  }

  @Get('pay')
  getPay(@Req() req: AuthenticatedRequest): Promise<ProfileFacts['pay']> {
    return this.facts.getPay(req.user.id);
  }

  @Patch('pay')
  updatePay(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(updateProfileFactSchemas.pay))
    body: ProfileFactChanges['pay'],
  ): Promise<ProfileFacts['pay']> {
    return this.facts.updatePay(req.user.id, body);
  }

  @Get('demographics')
  getDemographics(
    @Req() req: AuthenticatedRequest,
  ): Promise<ProfileFacts['demographics']> {
    return this.facts.getDemographics(req.user.id);
  }

  @Patch('demographics')
  updateDemographics(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(updateProfileFactSchemas.demographics))
    body: ProfileFactChanges['demographics'],
  ): Promise<ProfileFacts['demographics']> {
    return this.facts.updateDemographics(req.user.id, body);
  }
}
