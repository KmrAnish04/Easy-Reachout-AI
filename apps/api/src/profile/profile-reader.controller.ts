import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import {
  ProfileOverview,
  ProfileSectionsResponse,
  ReadProfileSectionsInput,
  readProfileSectionsSchema,
} from '@easy-reachout-ai/shared';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ProfileCaller, ProfileReader } from './profile-reader';

/** For the web app, where users see all of their own profile. */
@Controller('profile')
@UseGuards(JwtAuthGuard)
export class ProfileReaderController {
  constructor(private readonly reader: ProfileReader) {}

  @Get()
  getOverview(@Req() req: AuthenticatedRequest): Promise<ProfileOverview> {
    return this.reader.getOverview(toCaller(req));
  }

  @Get('sections')
  getSections(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(readProfileSectionsSchema))
    query: ReadProfileSectionsInput,
  ): Promise<ProfileSectionsResponse> {
    return this.reader.getSections(toCaller(req), query);
  }
}

function toCaller({ user }: AuthenticatedRequest): ProfileCaller {
  return { userId: user.id, canReadPrivate: true };
}
