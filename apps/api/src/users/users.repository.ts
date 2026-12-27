import { Injectable } from '@nestjs/common';
import { Prisma, User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Another user already has this email. */
export class EmailTakenError extends Error {}

/** Emails match in any case: the column is citext. */
@Injectable()
export class UsersRepository {
  constructor(private readonly prisma: PrismaService) {}

  findByEmail(email: string): Promise<User | null> {
    return this.prisma.user.findUnique({ where: { email } });
  }

  /** Null if the web app hasn't saved it yet. */
  async getTimezone(id: string): Promise<string | null> {
    const user = await this.prisma.user.findUnique({
      where: { id },
      select: { timezone: true },
    });
    return user?.timezone ?? null;
  }

  /** Does nothing if the user is gone. */
  async setTimezone(id: string, timezone: string): Promise<void> {
    await this.prisma.user.updateMany({ where: { id }, data: { timezone } });
  }

  /** Throws `EmailTakenError`, also when two requests race for one email. */
  async create(data: { email: string; passwordHash: string }): Promise<User> {
    try {
      return await this.prisma.user.create({ data });
    } catch (error) {
      const isDuplicate =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002';
      throw isDuplicate ? new EmailTakenError() : error;
    }
  }
}
