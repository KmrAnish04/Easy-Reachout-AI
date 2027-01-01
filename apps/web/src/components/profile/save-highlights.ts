import { isAxiosError } from 'axios';
import type {
  ProfileHighlight,
  SectionWithHighlights,
} from '@easy-reachout-ai/shared';
import {
  addHighlight,
  deleteHighlight,
  moveHighlight,
  updateHighlight,
} from '@/lib/profile-api';

export interface HighlightRow {
  /** Tells rows apart on screen and is never sent. */
  key: number;
  /** Only if it has been saved. */
  id?: string;
  text: string;
}

/**
 * Makes the saved highlights of a job or project match the rows. Each one is
 * its own request, so this keeps `saved` and the ids in `rows` up to date: after
 * a failure, calling it again goes on from there and adds nothing twice.
 */
export async function saveHighlights(
  section: SectionWithHighlights,
  parentId: string,
  saved: ProfileHighlight[],
  rows: HighlightRow[],
): Promise<void> {
  const wanted = rows.filter((row) => row.text.trim());

  for (const { id } of [...saved]) {
    if (wanted.some((row) => row.id === id)) continue;
    await deleteHighlight(section, parentId, id).catch((error: unknown) => {
      // Already deleted in another tab, which is what was asked for.
      if (!isAxiosError(error) || error.response?.status !== 404) throw error;
    });
    saved.splice(
      saved.findIndex((highlight) => highlight.id === id),
      1,
    );
  }

  for (const row of wanted) {
    const text = row.text.trim();
    const old = saved.find(({ id }) => id === row.id);
    if (!old) {
      const added = await addHighlight(section, parentId, text);
      row.id = added.id;
      saved.push(added);
    } else if (old.text !== text) {
      await updateHighlight(section, parentId, old.id, text);
      old.text = text;
    }
  }

  for (const [position, row] of wanted.entries()) {
    const from = saved.findIndex(({ id }) => id === row.id);
    if (from === position) continue;
    await moveHighlight(section, parentId, saved[from].id, position);
    saved.splice(position, 0, ...saved.splice(from, 1));
  }
}
