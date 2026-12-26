import type {
  AiCatalogProvider,
  AiCredentialResponse,
  AiSettings,
  AiUsage,
  CreateAiCredentialInput,
} from '@easy-reachout-ai/shared';
import { api } from './axios';

export const getAiCatalog = async () =>
  (await api.get<AiCatalogProvider[]>('/ai/catalog')).data;

export const getAiKeys = async () =>
  (await api.get<AiCredentialResponse[]>('/ai/credentials')).data;

export const addAiKey = async (input: CreateAiCredentialInput) =>
  (await api.post<AiCredentialResponse>('/ai/credentials', input)).data;

export const verifyAiKey = async (id: string) =>
  (await api.post<AiCredentialResponse>(`/ai/credentials/${id}/verify`)).data;

export const removeAiKey = async (id: string) => {
  await api.delete(`/ai/credentials/${id}`);
};

export const getAiSettings = async () =>
  (await api.get<AiSettings>('/ai/settings')).data;

export const saveAiSettings = async (settings: AiSettings) =>
  (await api.put<AiSettings>('/ai/settings', settings)).data;

export const getAiUsage = async () =>
  (await api.get<AiUsage>('/ai/usage')).data;
