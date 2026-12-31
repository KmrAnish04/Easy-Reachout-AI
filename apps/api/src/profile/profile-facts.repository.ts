import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { DemographicField } from '@easy-reachout-ai/shared';
import { PrismaService } from '../prisma/prisma.service';

/** Only what is set gets changed. */
export type ProfileChanges = Omit<
  Prisma.UserProfileUncheckedCreateInput,
  'userId'
>;
export type PrivateDetailsChanges = Omit<
  Prisma.UserPrivateDetailsUncheckedCreateInput,
  'userId'
>;

type ProfileRow<S extends Prisma.UserProfileSelect> =
  Prisma.UserProfileGetPayload<{ select: S }>;
type PrivateDetailsRow<S extends Prisma.UserPrivateDetailsSelect> =
  Prisma.UserPrivateDetailsGetPayload<{ select: S }>;

/**
 * Reads and saves the user's own row in the two tables of single facts, and
 * only the columns asked for. The first save adds the row.
 */
@Injectable()
export class ProfileFactsRepository {
  constructor(private readonly prisma: PrismaService) {}

  findProfile<S extends Prisma.UserProfileSelect>(
    userId: string,
    select: S,
  ): Promise<ProfileRow<S> | null> {
    return this.prisma.userProfile.findUnique({ where: { userId }, select });
  }

  saveProfile<S extends Prisma.UserProfileSelect>(
    userId: string,
    changes: ProfileChanges,
    select: S,
  ): Promise<ProfileRow<S>> {
    return this.prisma.userProfile.upsert({
      where: { userId },
      create: { ...changes, userId },
      update: changes,
      select,
    });
  }

  findPrivateDetails<S extends Prisma.UserPrivateDetailsSelect>(
    userId: string,
    select: S,
  ): Promise<PrivateDetailsRow<S> | null> {
    return this.prisma.userPrivateDetails.findUnique({
      where: { userId },
      select,
    });
  }

  savePrivateDetails<S extends Prisma.UserPrivateDetailsSelect>(
    userId: string,
    changes: PrivateDetailsChanges,
    select: S,
  ): Promise<PrivateDetailsRow<S>> {
    return savePrivateDetails(this.prisma, userId, changes, select);
  }

  /** For changes that depend on which demographics are declined already. */
  saveDemographics<S extends Prisma.UserPrivateDetailsSelect>(
    userId: string,
    toChanges: (declined: DemographicField[]) => PrivateDetailsChanges,
    select: S,
  ): Promise<PrivateDetailsRow<S>> {
    return this.prisma.$transaction(async (tx) => {
      // One at a time per user, so nothing changes between reading and saving.
      // It locks the user because the details may not have a row yet.
      await tx.$queryRaw`
        SELECT 1 FROM "users" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
      const saved = await tx.userPrivateDetails.findUnique({
        where: { userId },
        select: { declinedDemographics: true },
      });
      const changes = toChanges(saved?.declinedDemographics ?? []);
      return savePrivateDetails(tx, userId, changes, select);
    });
  }
}

function savePrivateDetails<S extends Prisma.UserPrivateDetailsSelect>(
  db: Prisma.TransactionClient,
  userId: string,
  changes: PrivateDetailsChanges,
  select: S,
): Promise<PrivateDetailsRow<S>> {
  return db.userPrivateDetails.upsert({
    where: { userId },
    create: { ...changes, userId },
    update: changes,
    select,
  });
}
