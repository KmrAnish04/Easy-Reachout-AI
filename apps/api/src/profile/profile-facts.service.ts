import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import {
  ProfileFactChanges,
  ProfileFacts,
  profileFactSchemas,
} from '@easy-reachout-ai/shared';
import { z } from 'zod';
import { toDate, toDay } from '../jobs/job-dates';
import { withDeclined } from './declined-demographics';
import { ProfileFactsRepository } from './profile-facts.repository';

// The columns of a section have the same names as its fields.
const contact = columnsOf(profileFactSchemas.contact);
const summary = columnsOf(profileFactSchemas.summary);
const preferences = columnsOf(profileFactSchemas.preferences);
const screening = columnsOf(profileFactSchemas.screening);
const pay = columnsOf(profileFactSchemas.pay);
const demographics = columnsOf(profileFactSchemas.demographics);

/** A user who hasn't saved anything gets every field as "not answered". */
@Injectable()
export class ProfileFactsService {
  constructor(private readonly facts: ProfileFactsRepository) {}

  async getContact(userId: string): Promise<ProfileFacts['contact']> {
    const saved = await this.facts.findProfile(userId, contact);
    return saved ?? profileFactSchemas.contact.parse({});
  }

  updateContact(
    userId: string,
    changes: ProfileFactChanges['contact'],
  ): Promise<ProfileFacts['contact']> {
    return this.facts.saveProfile(userId, changes, contact);
  }

  async getSummary(userId: string): Promise<ProfileFacts['summary']> {
    const saved = await this.facts.findProfile(userId, summary);
    return saved ?? profileFactSchemas.summary.parse({});
  }

  updateSummary(
    userId: string,
    changes: ProfileFactChanges['summary'],
  ): Promise<ProfileFacts['summary']> {
    return this.facts.saveProfile(userId, changes, summary);
  }

  async getPreferences(userId: string): Promise<ProfileFacts['preferences']> {
    const saved = await this.facts.findProfile(userId, preferences);
    return saved
      ? toPreferences(saved)
      : profileFactSchemas.preferences.parse({});
  }

  async updatePreferences(
    userId: string,
    changes: ProfileFactChanges['preferences'],
  ): Promise<ProfileFacts['preferences']> {
    const { lastWorkingDay, earliestStart } = changes;
    const saved = await this.facts.saveProfile(
      userId,
      {
        ...changes,
        lastWorkingDay: lastWorkingDay && toDate(lastWorkingDay),
        earliestStart: earliestStart && toDate(earliestStart),
      },
      preferences,
    );
    return toPreferences(saved);
  }

  async getScreening(userId: string): Promise<ProfileFacts['screening']> {
    const saved = await this.facts.findProfile(userId, screening);
    return saved ?? profileFactSchemas.screening.parse({});
  }

  updateScreening(
    userId: string,
    changes: ProfileFactChanges['screening'],
  ): Promise<ProfileFacts['screening']> {
    return this.facts.saveProfile(userId, changes, screening);
  }

  async getPay(userId: string): Promise<ProfileFacts['pay']> {
    const saved = await this.facts.findPrivateDetails(userId, pay);
    return saved ? toPay(saved) : profileFactSchemas.pay.parse({});
  }

  async updatePay(
    userId: string,
    changes: ProfileFactChanges['pay'],
  ): Promise<ProfileFacts['pay']> {
    return toPay(await this.facts.savePrivateDetails(userId, changes, pay));
  }

  async getDemographics(userId: string): Promise<ProfileFacts['demographics']> {
    const saved = await this.facts.findPrivateDetails(userId, demographics);
    return saved
      ? toDemographics(saved)
      : profileFactSchemas.demographics.parse({});
  }

  async updateDemographics(
    userId: string,
    input: ProfileFactChanges['demographics'],
  ): Promise<ProfileFacts['demographics']> {
    const saved = await this.facts.saveDemographics(
      userId,
      (declined) => {
        const { dateOfBirth, ...changes } = withDeclined(input, declined);
        return { ...changes, dateOfBirth: dateOfBirth && toDate(dateOfBirth) };
      },
      demographics,
    );
    return toDemographics(saved);
  }
}

function columnsOf<T extends z.ZodRawShape>(
  schema: z.ZodObject<T, 'strict'>,
): { [K in keyof T]: true } {
  return Object.fromEntries(
    Object.keys(schema.shape).map((field) => [field, true]),
  ) as { [K in keyof T]: true };
}

function toPreferences(
  row: Prisma.UserProfileGetPayload<{ select: typeof preferences }>,
): ProfileFacts['preferences'] {
  return {
    ...row,
    lastWorkingDay: row.lastWorkingDay && toDay(row.lastWorkingDay),
    earliestStart: row.earliestStart && toDay(row.earliestStart),
  };
}

function toPay(
  row: Prisma.UserPrivateDetailsGetPayload<{ select: typeof pay }>,
): ProfileFacts['pay'] {
  return {
    ...row,
    currentFixedPay: row.currentFixedPay?.toNumber() ?? null,
    currentVariablePay: row.currentVariablePay?.toNumber() ?? null,
    expectedPay: row.expectedPay?.toNumber() ?? null,
    minimumPay: row.minimumPay?.toNumber() ?? null,
  };
}

function toDemographics(
  row: Prisma.UserPrivateDetailsGetPayload<{ select: typeof demographics }>,
): ProfileFacts['demographics'] {
  return { ...row, dateOfBirth: row.dateOfBirth && toDay(row.dateOfBirth) };
}
