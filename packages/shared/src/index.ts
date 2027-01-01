// Placeholder for v1
// Future exports: Zod schemas for Job, User, etc.

export const SHARED_PACKAGE_VERSION = '0.1.0';

// This will be populated in later milestones with:
// - Zod validation schemas
// - Shared TypeScript types
// - Common utilities

export type HealthResponse = {
  status: 'ok';
};

export * from './access-tokens';
export * from './ai-catalog';
export * from './ai-credentials';
export * from './ai-settings';
export * from './ai-usage';
export * from './auth';
export { dateOnlySchema } from './fields';
export * from './jobs';
export * from './permissions';
export * from './profile';
export * from './profile-lists';
export * from './profile-reader';
export * from './tool-calls';
