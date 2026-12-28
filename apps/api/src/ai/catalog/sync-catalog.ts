/**
 * Writes catalog.ts into the database. Safe to run repeatedly.
 * Run with `pnpm --filter api ai:sync-catalog`. A running API picks up the
 * changes within a few minutes.
 */
import { Prisma, PrismaClient } from '@prisma/client';
import { Catalog, CatalogPrice, catalog } from './catalog';

// Many queries in one transaction: Prisma's default of 5 seconds can be too
// short for a database that isn't on this computer.
const TRANSACTION = { maxWait: 10_000, timeout: 60_000 };

export interface SyncReport {
  /** `provider/apiModelId` of every price row added. */
  newPrices: string[];
  /** In the database but not in the file. Left untouched. */
  missingProviders: string[];
  missingModels: string[];
}

export async function syncCatalog(
  prisma: PrismaClient,
  source: Catalog = catalog,
): Promise<SyncReport> {
  return prisma.$transaction(async (tx) => {
    const newPrices: string[] = [];

    for (const plan of source.plans) {
      const { id, ...data } = plan;
      await tx.plan.upsert({
        where: { id },
        create: { id, ...data },
        update: data,
      });
    }

    for (const provider of source.providers) {
      const { id: providerId, models, ...providerData } = provider;
      await tx.aiProvider.upsert({
        where: { id: providerId },
        create: { id: providerId, ...providerData },
        update: providerData,
      });

      const ids = new Map<string, string>();
      for (const model of models) {
        const { apiModelId, price, replacedBy: _, ...modelData } = model;
        const row = await tx.aiModel.upsert({
          where: { providerId_apiModelId: { providerId, apiModelId } },
          create: { providerId, apiModelId, ...modelData },
          update: modelData,
        });
        ids.set(apiModelId, row.id);

        if (await addPriceIfChanged(tx, row.id, price)) {
          newPrices.push(`${providerId}/${apiModelId}`);
        }
      }

      // Second pass: a replacement may be listed after the model it replaces.
      for (const { apiModelId, replacedBy } of models) {
        const replacedById = replacedBy ? ids.get(replacedBy) : null;
        if (replacedById === undefined) {
          throw new Error(
            `${providerId}/${apiModelId}: replacedBy "${replacedBy}" ` +
              'is not a model of this provider',
          );
        }
        await tx.aiModel.update({
          where: { id: ids.get(apiModelId) },
          data: { replacedById },
        });
      }
    }

    return { newPrices, ...(await findMissing(tx, source)) };
  }, TRANSACTION);
}

/** Price rows are never updated: a changed price is a new row. */
async function addPriceIfChanged(
  tx: Prisma.TransactionClient,
  modelId: string,
  price: CatalogPrice,
): Promise<boolean> {
  const latest = await tx.aiModelPrice.findFirst({
    where: { modelId },
    orderBy: { effectiveFrom: 'desc' },
  });
  const unchanged =
    latest !== null &&
    latest.inputMicroUsdPerMTok === price.inputMicroUsdPerMTok &&
    latest.outputMicroUsdPerMTok === price.outputMicroUsdPerMTok &&
    latest.cachedInputMicroUsdPerMTok === price.cachedInputMicroUsdPerMTok;
  if (unchanged) {
    return false;
  }
  await tx.aiModelPrice.create({ data: { modelId, ...price } });
  return true;
}

async function findMissing(
  tx: Prisma.TransactionClient,
  source: Catalog,
): Promise<Pick<SyncReport, 'missingProviders' | 'missingModels'>> {
  const providers = await tx.aiProvider.findMany({ include: { models: true } });
  const missingProviders: string[] = [];
  const missingModels: string[] = [];

  for (const row of providers) {
    const listed = source.providers.find((p) => p.id === row.id);
    if (!listed) {
      missingProviders.push(row.id);
    }
    for (const model of row.models) {
      if (!listed?.models.some((m) => m.apiModelId === model.apiModelId)) {
        missingModels.push(`${row.id}/${model.apiModelId}`);
      }
    }
  }

  return { missingProviders, missingModels };
}

async function main() {
  const prisma = new PrismaClient();
  try {
    const report = await syncCatalog(prisma);
    console.log(`Catalog synced. New price rows: ${report.newPrices.length}`);
    for (const name of report.newPrices) {
      console.log(`  + ${name}`);
    }
    for (const name of report.missingProviders) {
      console.warn(`Provider in the database but not in catalog.ts: ${name}`);
    }
    for (const name of report.missingModels) {
      console.warn(`Model in the database but not in catalog.ts: ${name}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error(error);
    process.exit(1);
  });
}
