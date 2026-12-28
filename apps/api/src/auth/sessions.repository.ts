import { Injectable } from '@nestjs/common';
import { User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/** Logins. A session that is gone or past its end no longer counts. */
@Injectable()
export class SessionsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /** Starts a session, clearing out the user's old ones. Returns its id. */
  async start(userId: string, expiresAt: Date): Promise<string> {
    const [, { id }] = await this.prisma.$transaction([
      this.prisma.session.deleteMany({
        where: { userId, expiresAt: { lte: new Date() } },
      }),
      this.prisma.session.create({ data: { userId, expiresAt } }),
    ]);
    return id;
  }

  /**
   * Whose session this is, or null if it has ended. Leaves out the password
   * hash, since this runs on every signed-in request.
   */
  async findUser(id: string): Promise<Pick<User, 'id' | 'email'> | null> {
    const session = await this.prisma.session.findUnique({
      where: { id, expiresAt: { gt: new Date() } },
      select: { user: { select: { id: true, email: true } } },
    });
    return session?.user ?? null;
  }

  /** Does nothing if the session has already ended. */
  async end(id: string): Promise<void> {
    await this.prisma.session.deleteMany({ where: { id } });
  }
}
