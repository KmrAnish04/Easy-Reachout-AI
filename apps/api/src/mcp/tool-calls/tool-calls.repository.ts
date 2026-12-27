import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class ToolCallsRepository {
  constructor(private readonly prisma: PrismaService) {}

  async save(call: Prisma.McpToolCallUncheckedCreateInput): Promise<void> {
    await this.prisma.mcpToolCall.create({ data: call });
  }

  async deleteBefore(date: Date): Promise<number> {
    const { count } = await this.prisma.mcpToolCall.deleteMany({
      where: { createdAt: { lt: date } },
    });
    return count;
  }
}
