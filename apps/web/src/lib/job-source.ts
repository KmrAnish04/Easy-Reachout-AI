import type { JobSource } from '@easy-reachout-ai/shared';

// Each matches the site itself and its subdomains. Indeed and Glassdoor have a
// domain per country, such as glassdoor.co.in.
const SOURCE_HOSTS: [RegExp, JobSource][] = [
  [/(^|\.)(linkedin\.com|lnkd\.in)$/, 'LINKEDIN'],
  [/(^|\.)naukri\.com$/, 'NAUKRI'],
  [/(^|\.)indeed\.(com|[a-z]{2}|com?\.[a-z]{2})$/, 'INDEED'],
  [/(^|\.)glassdoor\.(com|[a-z]{2}|com?\.[a-z]{2})$/, 'GLASSDOOR'],
  [/(^|\.)(wellfound\.com|angel\.co)$/, 'WELLFOUND'],
  [/(^|\.)instahyre\.com$/, 'INSTAHYRE'],
  [/(^|\.)(whatsapp\.com|wa\.me)$/, 'WHATSAPP'],
  [/(^|\.)(t\.me|telegram\.(me|org))$/, 'TELEGRAM'],
];

/** Where a job post was found, or null if the link doesn't say. */
export function detectJobSource(link: string): JobSource | null {
  let host: string;
  try {
    host = new URL(link.trim()).hostname;
  } catch {
    return null;
  }
  return SOURCE_HOSTS.find(([pattern]) => pattern.test(host))?.[1] ?? null;
}
