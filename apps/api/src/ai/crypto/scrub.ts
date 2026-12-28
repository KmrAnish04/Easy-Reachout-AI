const MASK = '[REDACTED]';

// Not preceded by a letter or digit, so words like "task-..." are left alone.
// An escaped newline or tab (as in JSON) still counts as a boundary.
const START = String.raw`(?:(?<![A-Za-z0-9])|(?<=\\[nrt]))`;

const PATTERNS = [
  // OpenAI (sk-, sk-proj-, sk-svcacct-) and Anthropic (sk-ant-). `*` covers
  // the partly masked keys that providers echo back.
  new RegExp(`${START}sk-[A-Za-z0-9_*-]{16,}`, 'g'),
  // Google API keys.
  /AIza[0-9A-Za-z_-]{20,}/g,
  new RegExp(`${START}AQ\\.[A-Za-z0-9_-]{20,}`, 'g'),
  // Whatever follows "Bearer", for custom endpoints with other key formats.
  /(?<=\bBearer\s+)[A-Za-z0-9._~+/=-]{8,}/gi,
];

function toText(value: unknown): string {
  if (typeof value === 'string') return value;
  if (value instanceof Error) {
    const text = value.stack ?? `${value.name}: ${value.message}`;
    return value.cause ? `${text}\nCaused by: ${toText(value.cause)}` : text;
  }
  try {
    return JSON.stringify(value) ?? String(value);
  } catch {
    return String(value);
  }
}

/**
 * Turns a message, error or object into text that's safe to log or return.
 * Pass the key in `secrets` when you have it: custom endpoint keys may match no
 * pattern.
 */
export function scrub(value: unknown, secrets: string[] = []): string {
  let text = toText(value);
  for (const secret of secrets) {
    if (secret) text = text.split(secret).join(MASK);
  }
  return PATTERNS.reduce((out, pattern) => out.replace(pattern, MASK), text);
}
