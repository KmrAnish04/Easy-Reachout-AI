import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import {
  findEntryIssues,
  HighlightInput,
  NewProfileEntry,
  ProfileEntry,
  ProfileEntryChanges,
  ProfileHighlight,
  ProfileListSection,
  SectionWithHighlights,
} from '@easy-reachout-ai/shared';
import { LinkedIds, toColumns, toEntry, toLinks } from './profile-entries';
import {
  DuplicateEntryError,
  ListName,
  ListOwner,
  ProfileLists,
  ProfileListsRepository,
} from './profile-lists.repository';

const names: Record<ListName, string> = {
  links: 'Link',
  target_roles: 'Target role',
  skills: 'Skill',
  experience: 'Job',
  projects: 'Project',
  education: 'Education',
  certifications: 'Certification',
  achievements: 'Achievement',
  languages: 'Language',
  work_authorization: 'Work authorization',
  saved_answers: 'Saved answer',
  references: 'Reference',
  highlights: 'Highlight',
};

/** Lists change one entry at a time, so the links between entries survive. */
@Injectable()
export class ProfileListsService {
  constructor(private readonly lists: ProfileListsRepository) {}

  async list<S extends ProfileListSection>(
    section: S,
    userId: string,
  ): Promise<ProfileEntry[S][]> {
    const rows = await this.lists.list(section, { userId });
    return rows.map((row) => toEntry[section](row));
  }

  /** Only the jobs or projects where at least one of these skills was used. */
  async listUsing<S extends SectionWithHighlights>(
    section: S,
    userId: string,
    skillIds: string[],
  ): Promise<ProfileEntry[S][]> {
    const rows = await this.lists.listUsing(section, userId, skillIds);
    return rows.map((row) => toEntry[section](row));
  }

  count(section: ProfileListSection, userId: string): Promise<number> {
    return this.lists.count(section, { userId });
  }

  async add<S extends ProfileListSection>(
    section: S,
    userId: string,
    entry: NewProfileEntry[S],
  ): Promise<ProfileEntry[S]> {
    const row = await this.change(section, userId, async (lists) => {
      await checkLinked(lists, userId, entry);
      return lists.add(
        section,
        { userId },
        toColumns[section](entry),
        toLinks(entry),
      );
    });
    return toEntry[section](row);
  }

  /** Changes only the fields that were sent. */
  async update<S extends ProfileListSection>(
    section: S,
    userId: string,
    id: string,
    changes: ProfileEntryChanges[S],
  ): Promise<ProfileEntry[S]> {
    const row = await this.change(section, userId, async (lists) => {
      const saved = await lists.find(section, { userId }, id);
      if (!saved) throw notFound(section);

      // An edit can be fine alone but not with what is saved, such as a new
      // start after the saved end.
      const issues = findEntryIssues({
        ...toEntry[section](saved),
        ...changes,
      });
      if (issues.length) {
        throw new BadRequestException(
          issues.map(({ field, message }) => `${field}: ${message}`),
        );
      }

      await checkLinked(lists, userId, changes);
      return lists.update(
        section,
        id,
        toColumns[section](changes),
        toLinks(changes),
      );
    });
    return toEntry[section](row);
  }

  async remove(
    section: ProfileListSection,
    userId: string,
    id: string,
  ): Promise<void> {
    await this.change(section, userId, async (lists) => {
      const removed = await lists.remove(section, { userId }, id);
      if (!removed) throw notFound(section);
    });
  }

  /** Returns the whole list in its new order. */
  async move<S extends ProfileListSection>(
    section: S,
    userId: string,
    id: string,
    position: number,
  ): Promise<ProfileEntry[S][]> {
    const rows = await this.change(section, userId, async (lists) => {
      const moved = await lists.move(section, { userId }, id, position);
      if (!moved) throw notFound(section);
      return moved;
    });
    return rows.map((row) => toEntry[section](row));
  }

  addHighlight(
    section: SectionWithHighlights,
    userId: string,
    parentId: string,
    highlight: HighlightInput,
  ): Promise<ProfileHighlight> {
    return this.changeHighlights(section, userId, parentId, (lists, owner) =>
      lists.add('highlights', owner, highlight),
    );
  }

  updateHighlight(
    section: SectionWithHighlights,
    userId: string,
    parentId: string,
    id: string,
    highlight: HighlightInput,
  ): Promise<ProfileHighlight> {
    return this.changeHighlights(
      section,
      userId,
      parentId,
      async (lists, owner) => {
        if (!(await lists.hasAll('highlights', owner, [id]))) {
          throw notFound('highlights');
        }
        return lists.update('highlights', id, highlight);
      },
    );
  }

  async removeHighlight(
    section: SectionWithHighlights,
    userId: string,
    parentId: string,
    id: string,
  ): Promise<void> {
    await this.changeHighlights(
      section,
      userId,
      parentId,
      async (lists, owner) => {
        const removed = await lists.remove('highlights', owner, id);
        if (!removed) throw notFound('highlights');
      },
    );
  }

  /** Returns all highlights of the job or project in their new order. */
  moveHighlight(
    section: SectionWithHighlights,
    userId: string,
    parentId: string,
    id: string,
    position: number,
  ): Promise<ProfileHighlight[]> {
    return this.changeHighlights(
      section,
      userId,
      parentId,
      async (lists, owner) => {
        const moved = await lists.move('highlights', owner, id, position);
        if (!moved) throw notFound('highlights');
        return moved;
      },
    );
  }

  /** Runs a change under a job or project, once it's known to be the user's. */
  private changeHighlights<T>(
    section: SectionWithHighlights,
    userId: string,
    parentId: string,
    run: (lists: ProfileLists, owner: ListOwner) => Promise<T>,
  ): Promise<T> {
    return this.change('highlights', userId, async (lists) => {
      await checkOwned(lists, section, userId, [parentId]);
      return run(
        lists,
        section === 'experience'
          ? { experienceId: parentId }
          : { projectId: parentId },
      );
    });
  }

  private async change<T>(
    list: ListName,
    userId: string,
    run: (lists: ProfileLists) => Promise<T>,
  ): Promise<T> {
    try {
      return await this.lists.change(userId, run);
    } catch (error) {
      throw error instanceof DuplicateEntryError
        ? new ConflictException(
            list === 'work_authorization'
              ? 'This country is already in your profile'
              : `${names[list]} is already in your profile`,
          )
        : error;
    }
  }
}

// The same answer for another user's entry as for a missing one.
function notFound(list: ListName): NotFoundException {
  return new NotFoundException(`${names[list]} not found`);
}

async function checkOwned(
  lists: ProfileLists,
  section: ProfileListSection,
  userId: string,
  ids: string[],
): Promise<void> {
  if (!ids.length) return;
  if (!(await lists.hasAll(section, { userId }, ids))) throw notFound(section);
}

/** The database doesn't check whose entries are linked, so this does. */
async function checkLinked(
  lists: ProfileLists,
  userId: string,
  { skillIds = [], experienceIds = [], projectIds = [] }: LinkedIds,
): Promise<void> {
  await checkOwned(lists, 'skills', userId, skillIds);
  await checkOwned(lists, 'experience', userId, experienceIds);
  await checkOwned(lists, 'projects', userId, projectIds);
}
