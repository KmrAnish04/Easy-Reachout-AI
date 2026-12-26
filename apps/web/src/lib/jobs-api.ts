import type {
  CreateJobInput,
  ChangeJobStatusInput,
  JobListResponse,
  JobResponse,
  UpdateJobInput,
} from '@easy-reachout-ai/shared';
import { api } from './axios';

/** `query` is the query string, as made in `job-filters.ts`. */
export const listJobs = async (query: string, signal?: AbortSignal) =>
  (
    await api.get<JobListResponse>('/jobs', {
      params: new URLSearchParams(query),
      signal,
    })
  ).data;

export const getJob = async (id: string) =>
  (await api.get<JobResponse>(`/jobs/${encodeURIComponent(id)}`)).data;

export const createJob = async (input: CreateJobInput) =>
  (await api.post<JobResponse>('/jobs', input)).data;

export const updateJob = async (id: string, input: UpdateJobInput) =>
  (await api.patch<JobResponse>(`/jobs/${encodeURIComponent(id)}`, input)).data;

export const deleteJob = async (id: string) => {
  await api.delete(`/jobs/${encodeURIComponent(id)}`);
};

export const changeJobStatus = async (
  id: string,
  input: ChangeJobStatusInput,
) =>
  (
    await api.patch<JobResponse>(
      `/jobs/${encodeURIComponent(id)}/status`,
      input,
    )
  ).data;
