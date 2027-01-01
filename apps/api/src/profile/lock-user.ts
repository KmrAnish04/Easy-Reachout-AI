import { Prisma } from '@prisma/client';

/**
 * Makes changes to one user's profile wait for each other until the transaction
 * ends, so nothing changes between reading and saving.
 */
export async function lockUser(
  tx: Prisma.TransactionClient,
  userId: string,
): Promise<void> {
  await tx.$queryRaw`
    SELECT 1 FROM "users" WHERE "id" = ${userId} FOR NO KEY UPDATE`;
}
