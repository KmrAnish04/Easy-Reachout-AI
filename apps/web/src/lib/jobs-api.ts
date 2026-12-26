import type {
  CreateJobInput,
  JobResponse,
  UpdateJobInput,
} from '@easy-reachout-ai/shared';
import { api } from './axios';

export const getJob = async (id: string) =>
  (await api.get<JobResponse>(`/jobs/${encodeURIComponent(id)}`)).data;

export const createJob = async (input: CreateJobInput) =>
  (await api.post<JobResponse>('/jobs', input)).data;

export const updateJob = async (id: string, input: UpdateJobInput) =>
  (await api.patch<JobResponse>(`/jobs/${encodeURIComponent(id)}`, input)).data;
