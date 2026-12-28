import { Response } from 'supertest';

/** The cookies a response sets. Supertest types the header as one string. */
export function setCookies(response: Response): string[] {
  return (response.headers['set-cookie'] ?? []) as unknown as string[];
}

/** The cookie with this name. Fails the test if the response doesn't set it. */
export function findCookie(response: Response, name: string): string {
  const cookie = setCookies(response).find((c) => c.startsWith(`${name}=`));
  if (!cookie) throw new Error(`The response doesn't set ${name}`);
  return cookie;
}
