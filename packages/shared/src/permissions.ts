import { z } from 'zod';

/**
 * Everything a caller can be allowed to do. This is the only list: access
 * tokens use it now, and user roles will too.
 */
export const permissionSchema = z.enum(['jobs:read', 'jobs:write']);
export type Permission = z.infer<typeof permissionSchema>;
