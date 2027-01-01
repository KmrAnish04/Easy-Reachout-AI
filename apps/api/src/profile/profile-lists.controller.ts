import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Req,
  Type,
  UseGuards,
} from '@nestjs/common';
import {
  createProfileEntrySchemas,
  HighlightInput,
  highlightSchema,
  MoveProfileEntryInput,
  moveProfileEntrySchema,
  NewProfileEntry,
  ProfileEntry,
  ProfileEntryChanges,
  profileEntryFields,
  ProfileHighlight,
  ProfileListSection,
  SectionWithHighlights,
  updateProfileEntrySchemas,
} from '@easy-reachout-ai/shared';
import { ZodType, ZodTypeDef } from 'zod';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { ProfileListsService } from './profile-lists.service';

// Says which schema gives which type, for a section that isn't known yet.
type Schemas<T> = { [S in keyof T]: ZodType<T[S], ZodTypeDef, unknown> };
const createSchemas: Schemas<NewProfileEntry> = createProfileEntrySchemas;
const updateSchemas: Schemas<ProfileEntryChanges> = updateProfileEntrySchemas;

/** Every list works the same way, so each section gets a controller like this. */
function listController<S extends ProfileListSection>(
  section: S,
): Type<unknown> {
  @Controller(`profile/${section}`)
  @UseGuards(JwtAuthGuard)
  class ProfileListController {
    constructor(private readonly lists: ProfileListsService) {}

    @Get()
    list(@Req() req: AuthenticatedRequest): Promise<ProfileEntry[S][]> {
      return this.lists.list(section, req.user.id);
    }

    @Post()
    add(
      @Req() req: AuthenticatedRequest,
      @Body(new ZodValidationPipe(createSchemas[section]))
      body: NewProfileEntry[S],
    ): Promise<ProfileEntry[S]> {
      return this.lists.add(section, req.user.id, body);
    }

    @Patch(':id')
    update(
      @Req() req: AuthenticatedRequest,
      @Param('id') id: string,
      @Body(new ZodValidationPipe(updateSchemas[section]))
      body: ProfileEntryChanges[S],
    ): Promise<ProfileEntry[S]> {
      return this.lists.update(section, req.user.id, id, body);
    }

    @Patch(':id/position')
    move(
      @Req() req: AuthenticatedRequest,
      @Param('id') id: string,
      @Body(new ZodValidationPipe(moveProfileEntrySchema))
      { position }: MoveProfileEntryInput,
    ): Promise<ProfileEntry[S][]> {
      return this.lists.move(section, req.user.id, id, position);
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    remove(
      @Req() req: AuthenticatedRequest,
      @Param('id') id: string,
    ): Promise<void> {
      return this.lists.remove(section, req.user.id, id);
    }
  }
  return ProfileListController;
}

/** GET on the section returns the highlights with their job or project. */
function highlightsController(section: SectionWithHighlights): Type<unknown> {
  @Controller(`profile/${section}/:parentId/highlights`)
  @UseGuards(JwtAuthGuard)
  class ProfileHighlightsController {
    constructor(private readonly lists: ProfileListsService) {}

    @Post()
    add(
      @Req() req: AuthenticatedRequest,
      @Param('parentId') parentId: string,
      @Body(new ZodValidationPipe(highlightSchema)) body: HighlightInput,
    ): Promise<ProfileHighlight> {
      return this.lists.addHighlight(section, req.user.id, parentId, body);
    }

    @Patch(':id')
    update(
      @Req() req: AuthenticatedRequest,
      @Param('parentId') parentId: string,
      @Param('id') id: string,
      @Body(new ZodValidationPipe(highlightSchema)) body: HighlightInput,
    ): Promise<ProfileHighlight> {
      return this.lists.updateHighlight(
        section,
        req.user.id,
        parentId,
        id,
        body,
      );
    }

    @Patch(':id/position')
    move(
      @Req() req: AuthenticatedRequest,
      @Param('parentId') parentId: string,
      @Param('id') id: string,
      @Body(new ZodValidationPipe(moveProfileEntrySchema))
      { position }: MoveProfileEntryInput,
    ): Promise<ProfileHighlight[]> {
      return this.lists.moveHighlight(
        section,
        req.user.id,
        parentId,
        id,
        position,
      );
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    remove(
      @Req() req: AuthenticatedRequest,
      @Param('parentId') parentId: string,
      @Param('id') id: string,
    ): Promise<void> {
      return this.lists.removeHighlight(section, req.user.id, parentId, id);
    }
  }
  return ProfileHighlightsController;
}

const sections = Object.keys(profileEntryFields) as ProfileListSection[];

export const profileListControllers = [
  ...sections.map((section) => listController(section)),
  highlightsController('experience'),
  highlightsController('projects'),
];
