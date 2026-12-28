import { Injectable } from '@nestjs/common';
import { AiModelTier } from '@prisma/client';
import { AiSettings } from '@easy-reachout-ai/shared';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AiSettingsRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * The defaults if the user never saved any. A choice whose key was removed
   * counts as no choice.
   */
  async findForUser(userId: string): Promise<AiSettings> {
    const [settings, choices] = await Promise.all([
      this.prisma.userAiSettings.findUnique({ where: { userId } }),
      this.prisma.userModelChoice.findMany({
        where: { userId, credential: { status: { not: 'REVOKED' } } },
        select: {
          tier: true,
          credentialId: true,
          modelId: true,
          customModelName: true,
        },
      }),
    ]);
    const choiceFor = (wanted: AiModelTier) => {
      const found = choices.find(({ tier }) => tier === wanted);
      if (!found) return null;
      const { tier: _, ...choice } = found;
      return choice;
    };

    return {
      mode: settings?.mode ?? 'PLATFORM',
      allowPlatformFallback: settings?.allowPlatformFallback ?? false,
      models: { FAST: choiceFor('FAST'), SMART: choiceFor('SMART') },
    };
  }

  /** Replaces everything at once. */
  async saveForUser(
    userId: string,
    { mode, allowPlatformFallback, models }: AiSettings,
  ): Promise<void> {
    const tiers: AiModelTier[] = ['FAST', 'SMART'];
    const choices = tiers.flatMap((tier) => {
      const choice = models[tier];
      return choice ? [{ userId, tier, ...choice }] : [];
    });

    await this.prisma.$transaction([
      // First, because it locks the row: two saves at once then take turns.
      this.prisma.userAiSettings.upsert({
        where: { userId },
        create: { userId, mode, allowPlatformFallback },
        update: { mode, allowPlatformFallback },
      }),
      this.prisma.userModelChoice.deleteMany({ where: { userId } }),
      this.prisma.userModelChoice.createMany({ data: choices }),
    ]);
  }
}
