import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

const period = {
  id: true,
  startDate: true,
  endDate: true,
  isCurrent: true,
} satisfies Prisma.UserProjectSelect;

/** Small parts of the lists, for what is calculated from them. */
@Injectable()
export class ProfileReaderRepository {
  constructor(private readonly prisma: PrismaService) {}

  findJobPeriods(userId: string) {
    return this.prisma.userExperience.findMany({
      where: { userId },
      select: { ...period, jobType: true, company: true, title: true },
      orderBy: [{ position: 'asc' }, { id: 'asc' }],
    });
  }

  findProjectPeriods(userId: string) {
    return this.prisma.userProject.findMany({
      where: { userId },
      select: period,
    });
  }

  /** Ignores capitals, as the column does. */
  findSkills(
    userId: string,
    names: string[],
  ): Promise<{ id: string; name: string }[]> {
    return this.prisma.userSkill.findMany({
      where: { userId, name: { in: names } },
      select: { id: true, name: true },
    });
  }
}
