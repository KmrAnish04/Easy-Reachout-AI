import type {
  ProfileContent,
  ProfileEntry,
  ProfileFactChanges,
  ProfileFacts,
  ProfileHighlight,
  ProfileListSection,
  ProfileOverview,
  ProfileSection,
  SectionWithHighlights,
} from '@easy-reachout-ai/shared';
import { api } from './axios';

const entryPath = (section: ProfileListSection, id: string) =>
  `/profile/${section}/${encodeURIComponent(id)}`;

export const getProfileOverview = async (signal?: AbortSignal) =>
  (await api.get<ProfileOverview>('/profile', { signal })).data;

/** Only the named sections, with everything calculated from them. */
export const getProfileSections = async <S extends ProfileSection>(
  sections: S[],
  signal?: AbortSignal,
) =>
  (
    await api.get<{ sections: Pick<ProfileContent, S> }>('/profile/sections', {
      params: { sections: sections.join(',') },
      signal,
    })
  ).data.sections;

export const updateProfileFacts = async <S extends keyof ProfileFacts>(
  section: S,
  changes: ProfileFactChanges[S],
) => (await api.patch<ProfileFacts[S]>(`/profile/${section}`, changes)).data;

export const listProfileEntries = async <S extends ProfileListSection>(
  section: S,
) => (await api.get<ProfileEntry[S][]>(`/profile/${section}`)).data;

/** `input` has already been checked with the section's schema. */
export const addProfileEntry = async <S extends ProfileListSection>(
  section: S,
  input: object,
) => (await api.post<ProfileEntry[S]>(`/profile/${section}`, input)).data;

export const updateProfileEntry = async <S extends ProfileListSection>(
  section: S,
  id: string,
  changes: object,
) => (await api.patch<ProfileEntry[S]>(entryPath(section, id), changes)).data;

export const deleteProfileEntry = async (
  section: ProfileListSection,
  id: string,
) => {
  await api.delete(entryPath(section, id));
};

export const moveProfileEntry = async (
  section: ProfileListSection,
  id: string,
  position: number,
) => {
  await api.patch(`${entryPath(section, id)}/position`, { position });
};

const highlightsPath = (section: SectionWithHighlights, parentId: string) =>
  `${entryPath(section, parentId)}/highlights`;

export const addHighlight = async (
  section: SectionWithHighlights,
  parentId: string,
  text: string,
) =>
  (
    await api.post<ProfileHighlight>(highlightsPath(section, parentId), {
      text,
    })
  ).data;

export const updateHighlight = async (
  section: SectionWithHighlights,
  parentId: string,
  id: string,
  text: string,
) => {
  await api.patch(
    `${highlightsPath(section, parentId)}/${encodeURIComponent(id)}`,
    { text },
  );
};

export const deleteHighlight = async (
  section: SectionWithHighlights,
  parentId: string,
  id: string,
) => {
  await api.delete(
    `${highlightsPath(section, parentId)}/${encodeURIComponent(id)}`,
  );
};

export const moveHighlight = async (
  section: SectionWithHighlights,
  parentId: string,
  id: string,
  position: number,
) => {
  await api.patch(
    `${highlightsPath(section, parentId)}/${encodeURIComponent(id)}/position`,
    { position },
  );
};
