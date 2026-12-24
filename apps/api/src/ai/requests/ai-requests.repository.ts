import { Injectable } from '@nestjs/common';
import { AiRequest } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

/** The log of calls to AI providers. Never holds prompt or response text. */
@Injectable()
export class AiRequestsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Adds a PENDING row and returns its id. */
  async start(
    data: Pick<
      AiRequest,
      | 'payer'
      | 'userId'
      | 'credentialId'
      | 'providerId'
      | 'purpose'
      | 'startedAt'
    >,
  ): Promise<string> {
    const { id } = await this.prisma.aiRequest.create({ data });
    return id;
  }

  async finish(
    id: string,
    data: Pick<
      AiRequest,
      'status' | 'errorType' | 'httpStatus' | 'latencyMs' | 'finishedAt'
    >,
  ): Promise<void> {
    await this.prisma.aiRequest.update({ where: { id }, data });
  }
}
