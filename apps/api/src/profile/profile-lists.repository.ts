import { Injectable } from '@nestjs/common';
import { Prisma, PrismaClient } from '@prisma/client';
import {
  highlightSchema,
  ProfileListSection,
  profileEntryFields as fields,
  SectionWithHighlights,
} from '@easy-reachout-ai/shared';
import { PrismaService } from '../prisma/prisma.service';
import { columnsOf } from './columns-of';
import { lockUser } from './lock-user';

/** The user already has an entry with this name, or for this country. */
export class DuplicateEntryError extends Error {}

/** Every list: the sections, and the highlights under a job or project. */
export type ListName = ProfileListSection | 'highlights';

/** Whose list it is. Highlights belong to a job or project, not to a user. */
export type ListOwner =
  { userId: string } | { experienceId: string } | { projectId: string };

const tables = {
  links: { model: 'userLink', table: 'user_links' },
  target_roles: { model: 'userTargetRole', table: 'user_target_roles' },
  skills: { model: 'userSkill', table: 'user_skills' },
  experience: { model: 'userExperience', table: 'user_experiences' },
  projects: { model: 'userProject', table: 'user_projects' },
  education: { model: 'userEducation', table: 'user_educations' },
  certifications: { model: 'userCertification', table: 'user_certifications' },
  achievements: { model: 'userAchievement', table: 'user_achievements' },
  languages: { model: 'userLanguage', table: 'user_languages' },
  work_authorization: {
    model: 'userWorkAuthorization',
    table: 'user_work_authorizations',
  },
  saved_answers: { model: 'userSavedAnswer', table: 'user_saved_answers' },
  references: { model: 'userReference', table: 'user_references' },
  highlights: { model: 'userHighlight', table: 'user_highlights' },
} as const satisfies Record<
  ListName,
  { model: Uncapitalize<Prisma.ModelName>; table: string }
>;

// The id settles ties, so the order never changes by itself.
const byPosition = [{ position: 'asc' as const }, { id: 'asc' as const }];

const highlights = {
  select: { id: true, ...columnsOf(highlightSchema) },
  orderBy: byPosition,
} satisfies Prisma.UserExperience$highlightsArgs;

const skills = {
  select: { skillId: true },
  orderBy: { skill: { position: 'asc' } },
} satisfies Prisma.UserExperience$skillsArgs;

/** What is read of an entry: its id and fields, not whose it is or where. */
const selects = {
  links: { id: true, ...columnsOf(fields.links) },
  target_roles: { id: true, ...columnsOf(fields.target_roles) },
  skills: {
    id: true,
    ...columnsOf(fields.skills.omit({ experienceIds: true, projectIds: true })),
    experiences: {
      select: { experienceId: true },
      orderBy: { experience: { position: 'asc' } },
    },
    projects: {
      select: { projectId: true },
      orderBy: { project: { position: 'asc' } },
    },
  },
  experience: {
    id: true,
    ...columnsOf(fields.experience.omit({ skillIds: true })),
    skills,
    highlights,
  },
  projects: {
    id: true,
    ...columnsOf(fields.projects.omit({ skillIds: true })),
    skills,
    highlights,
  },
  education: { id: true, ...columnsOf(fields.education) },
  certifications: { id: true, ...columnsOf(fields.certifications) },
  achievements: { id: true, ...columnsOf(fields.achievements) },
  languages: { id: true, ...columnsOf(fields.languages) },
  work_authorization: { id: true, ...columnsOf(fields.work_authorization) },
  saved_answers: { id: true, ...columnsOf(fields.saved_answers) },
  references: { id: true, ...columnsOf(fields.references) },
  highlights: highlights.select,
} as const satisfies Record<ListName, object>;

type Model<L extends ListName> = PrismaClient[(typeof tables)[L]['model']];

/** An entry as it is read from the database. */
export type EntryRow<L extends ListName> = Prisma.Result<
  Model<L>,
  { select: (typeof selects)[L] },
  'findFirstOrThrow'
>;

/** The columns to save. Only what is set gets changed. */
export type EntryColumns<L extends ListName> = Prisma.Args<
  Model<L>,
  'updateMany'
>['data'];

/** Rows that link an entry to others. A list that is set replaces the old one. */
export interface EntryLinks {
  skills?: { skillId: string }[];
  experiences?: { experienceId: string }[];
  projects?: { projectId: string }[];
}

/** Jobs or projects where at least one of these skills was used. */
interface UsedSkills {
  skills: { some: { skillId: { in: string[] } } };
}

type Where = ListOwner & {
  id?: string | { in: string[] };
} & Partial<UsedSkills>;

/** The calls used below. They work the same on every one of the tables. */
interface EntryTable<Row> {
  findMany(args: {
    where: Where;
    select: object;
    orderBy: object[];
  }): Promise<(Row & { id: string })[]>;
  findFirst(args: { where: Where; select: object }): Promise<Row | null>;
  count(args: { where: Where }): Promise<number>;
  aggregate(args: {
    where: Where;
    _max: { position: true };
  }): Promise<{ _max: { position: number | null } }>;
  create(args: { data: object; select: object }): Promise<Row>;
  update(args: {
    where: { id: string };
    data: object;
    select: object;
  }): Promise<Row>;
  deleteMany(args: { where: Where }): Promise<{ count: number }>;
}

@Injectable()
export class ProfileListsRepository {
  constructor(private readonly prisma: PrismaService) {}

  list<L extends ListName>(list: L, owner: ListOwner): Promise<EntryRow<L>[]> {
    return new ProfileLists(this.prisma).all(list, owner);
  }

  /** Only the jobs or projects where at least one of these skills was used. */
  listUsing<S extends SectionWithHighlights>(
    section: S,
    userId: string,
    skillIds: string[],
  ): Promise<EntryRow<S>[]> {
    return new ProfileLists(this.prisma).all(
      section,
      { userId },
      { skills: { some: { skillId: { in: skillIds } } } },
    );
  }

  count(list: ListName, owner: ListOwner): Promise<number> {
    return new ProfileLists(this.prisma).count(list, owner);
  }

  /**
   * Runs one change at a time per user, and saves nothing if it throws. Throws
   * `DuplicateEntryError` for a skill, language or country saved twice.
   */
  async change<T>(
    userId: string,
    run: (lists: ProfileLists) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.prisma.$transaction(async (tx) => {
        await lockUser(tx, userId);
        return run(new ProfileLists(tx));
      });
    } catch (error) {
      const isDuplicate =
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002';
      throw isDuplicate ? new DuplicateEntryError() : error;
    }
  }
}

/** The lists as one transaction sees them. */
export class ProfileLists {
  constructor(private readonly db: Prisma.TransactionClient) {}

  all<L extends ListName>(
    list: L,
    owner: ListOwner,
    usedSkills?: UsedSkills,
  ): Promise<EntryRow<L>[]> {
    return this.table(list).findMany({
      where: { ...owner, ...usedSkills },
      select: selects[list],
      orderBy: byPosition,
    });
  }

  find<L extends ListName>(
    list: L,
    owner: ListOwner,
    id: string,
  ): Promise<EntryRow<L> | null> {
    return this.table(list).findFirst({
      where: { ...owner, id },
      select: selects[list],
    });
  }

  count(list: ListName, owner: ListOwner): Promise<number> {
    return this.table(list).count({ where: owner });
  }

  /** Whether all of these are in this owner's list. Each id is given once. */
  async hasAll(
    list: ListName,
    owner: ListOwner,
    ids: string[],
  ): Promise<boolean> {
    const count = await this.table(list).count({
      where: { ...owner, id: { in: ids } },
    });
    return count === ids.length;
  }

  /** Adds an entry at the end. */
  async add<L extends ListName>(
    list: L,
    owner: ListOwner,
    columns: EntryColumns<L>,
    links: EntryLinks = {},
  ): Promise<EntryRow<L>> {
    const table = this.table(list);
    const last = await table.aggregate({
      where: owner,
      _max: { position: true },
    });
    return table.create({
      data: {
        ...columns,
        ...eachLink(links, (rows) => ({ create: rows })),
        ...owner,
        position: (last._max.position ?? -1) + 1,
      },
      select: selects[list],
    });
  }

  /** The caller checks whose entry it is. */
  update<L extends ListName>(
    list: L,
    id: string,
    columns: EntryColumns<L>,
    links: EntryLinks = {},
  ): Promise<EntryRow<L>> {
    return this.table(list).update({
      where: { id },
      data: {
        ...columns,
        ...eachLink(links, (rows) => ({ deleteMany: {}, create: rows })),
      },
      select: selects[list],
    });
  }

  async remove(list: ListName, owner: ListOwner, id: string): Promise<boolean> {
    const { count } = await this.table(list).deleteMany({
      where: { ...owner, id },
    });
    return count > 0;
  }

  /** Returns the list in its new order, or null if the entry isn't in it. */
  async move<L extends ListName>(
    list: L,
    owner: ListOwner,
    id: string,
    position: number,
  ): Promise<EntryRow<L>[] | null> {
    const rows = await this.table(list).findMany({
      where: owner,
      select: selects[list],
      orderBy: byPosition,
    });
    const from = rows.findIndex((row) => row.id === id);
    if (from === -1) return null;
    rows.splice(position, 0, ...rows.splice(from, 1));

    // The table name is one of the constants above, never input.
    await this.db.$executeRaw`
      UPDATE ${Prisma.raw(`"${tables[list].table}"`)} AS entry
      SET "position" = moved."number" - 1
      FROM unnest(${rows.map((row) => row.id)}::text[])
        WITH ORDINALITY AS moved("id", "number")
      WHERE entry."id" = moved."id"`;
    return rows;
  }

  // Prisma gives each table its own type, and TypeScript can't call one of
  // several. What goes in and comes out is still checked, by EntryColumns and
  // EntryRow.
  private table<L extends ListName>(list: L): EntryTable<EntryRow<L>> {
    return this.db[tables[list].model] as unknown as EntryTable<EntryRow<L>>;
  }
}

function eachLink(
  links: EntryLinks,
  toWrite: (rows: object[]) => object,
): object {
  return Object.fromEntries(
    Object.entries(links).map(([relation, rows]: [string, object[]]) => [
      relation,
      toWrite(rows),
    ]),
  );
}
