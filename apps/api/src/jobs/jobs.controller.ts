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
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ChangeJobStatusInput,
  changeJobStatusSchema,
  CreateJobInput,
  createJobSchema,
  JobListResponse,
  JobResponse,
  ListJobsQuery,
  listJobsQuerySchema,
  UpdateJobInput,
  updateJobSchema,
} from '@easy-reachout-ai/shared';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ZodValidationPipe } from '../common/zod-validation.pipe';
import { JobsService } from './jobs.service';

@Controller('jobs')
@UseGuards(JwtAuthGuard)
export class JobsController {
  constructor(private readonly jobs: JobsService) {}

  @Get()
  list(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(listJobsQuerySchema)) query: ListJobsQuery,
  ): Promise<JobListResponse> {
    return this.jobs.list(req.user.id, query);
  }

  @Post()
  create(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createJobSchema)) body: CreateJobInput,
  ): Promise<JobResponse> {
    return this.jobs.create(req.user.id, body);
  }

  @Get(':id')
  get(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<JobResponse> {
    return this.jobs.get(req.user.id, id);
  }

  @Patch(':id')
  update(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateJobSchema)) body: UpdateJobInput,
  ): Promise<JobResponse> {
    return this.jobs.update(req.user.id, id, body);
  }

  @Patch(':id/status')
  changeStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(changeJobStatusSchema))
    body: ChangeJobStatusInput,
  ): Promise<JobResponse> {
    return this.jobs.update(req.user.id, id, body);
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  remove(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
  ): Promise<void> {
    return this.jobs.remove(req.user.id, id);
  }
}
