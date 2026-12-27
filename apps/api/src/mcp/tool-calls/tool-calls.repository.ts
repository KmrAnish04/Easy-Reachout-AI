import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

const PAGE_SIZE = 20;

const listedCall = {
  id: true,
  requestId: true,
  tool: true,
  result: true,
  error: true,
  createdAt: true,
  token: { select: { name: true, last4: true } },
  job: { select: { id: true, title: true, company: true } },
} satisfies Prisma.McpToolCallSelect;

export type ListedCall = Prisma.McpToolCallGetPayload<{
  select: typeof listedCall;
}>;

@Injectable()
export class ToolCallsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(call: Prisma.McpToolCallUncheckedCreateInput): Promise<void> {
    await this.prisma.mcpToolCall.create({ data: call });
  }

  /** Newest first. `cursor` is the last call of the page before. */
  async list(
    userId: string,
    cursor?: string,
  ): Promise<{ calls: ListedCall[]; hasMore: boolean }> {
    const calls = await this.prisma.mcpToolCall.findMany({
      where: { userId },
      select: listedCall,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: PAGE_SIZE + 1, // one more, to see if there is another page
      ...(cursor && { cursor: { id: cursor }, skip: 1 }),
    });
    return {
      calls: calls.slice(0, PAGE_SIZE),
      hasMore: calls.length > PAGE_SIZE,
    };
  }

  async deleteBefore(date: Date): Promise<number> {
    const { count } = await this.prisma.mcpToolCall.deleteMany({
      where: { createdAt: { lt: date } },
    });
    return count;
  }
}
