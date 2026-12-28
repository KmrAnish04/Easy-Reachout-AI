import type {
  AccessTokenResponse,
  CreateAccessTokenInput,
  CreatedAccessTokenResponse,
} from '@easy-reachout-ai/shared';
import { api } from './axios';

export const getAccessTokens = async (signal?: AbortSignal) =>
  (await api.get<AccessTokenResponse[]>('/access-tokens', { signal })).data;

export const createAccessToken = async (input: CreateAccessTokenInput) =>
  (await api.post<CreatedAccessTokenResponse>('/access-tokens', input)).data;

export const revokeAccessToken = async (id: string) => {
  await api.delete(`/access-tokens/${id}`);
};
