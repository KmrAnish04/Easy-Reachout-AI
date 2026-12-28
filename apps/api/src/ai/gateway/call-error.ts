import type { AiAdapter, AiErrorType } from '@prisma/client';
import { UnsafeUrlError } from '../credentials/safe-url';

/** Messages are safe to show to the user. */
const MESSAGES: Record<AiErrorType, string> = {
  AUTH: 'The AI provider rejected the API key',
  RATE_LIMIT: 'The AI provider is busy or its limit was reached',
  TIMEOUT: 'The AI provider did not answer in time',
  BAD_REQUEST: 'The AI provider did not accept the request',
  BAD_OUTPUT: 'The AI gave an answer that could not be used',
  PROVIDER_ERROR: 'The AI provider had a problem',
  LIMIT_REACHED: "You have used up this month's AI budget",
  UNKNOWN: 'The AI call failed',
};

/** A failed model call. Never holds the key, the prompt or the response. */
export class AiCallError extends Error {
  constructor(
    readonly errorType: AiErrorType,
    readonly httpStatus: number | null = null,
  ) {
    super(MESSAGES[errorType]);
  }
}

// What the OpenAI SDK throws when the output is cut off, blocked or not JSON.
const BAD_OUTPUT = [
  'LengthFinishReasonError',
  'ContentFilterFinishReasonError',
  'SyntaxError',
];
// No answer at all: the name each SDK gives a failed connection.
const NO_CONNECTION = ['APIConnectionError', 'GoogleGenerativeAIError'];

/** Sorts an SDK's error into one of our types. */
export function toCallError(
  error: unknown,
  adapter: AiAdapter,
  timedOut: boolean,
): AiCallError {
  if (error instanceof AiCallError) return error;
  if (timedOut) return new AiCallError('TIMEOUT');

  const status = (error as { status?: unknown } | null)?.status;
  if (typeof status === 'number') {
    return new AiCallError(typeOfStatus(status, error, adapter), status);
  }

  if (wasUnsafeUrl(error)) return new AiCallError('BAD_REQUEST');
  const name = error instanceof Error ? error.constructor.name : '';
  if (BAD_OUTPUT.includes(name)) return new AiCallError('BAD_OUTPUT');
  if (NO_CONNECTION.includes(name)) return new AiCallError('PROVIDER_ERROR');
  return new AiCallError('UNKNOWN');
}

function typeOfStatus(
  status: number,
  error: unknown,
  adapter: AiAdapter,
): AiErrorType {
  if (status === 401 || status === 403) return 'AUTH';
  if (status === 408) return 'TIMEOUT';
  if (status === 429) return 'RATE_LIMIT';
  if (status >= 500) return 'PROVIDER_ERROR';
  // Google answers a bad key with 400, not 401.
  return adapter === 'GOOGLE' && String(error).includes('API_KEY_INVALID')
    ? 'AUTH'
    : 'BAD_REQUEST';
}

/** SDKs wrap the error that `ProviderFetch` throws. */
function wasUnsafeUrl(error: unknown): boolean {
  let current = error;
  for (let depth = 0; depth < 5 && current instanceof Error; depth++) {
    if (current instanceof UnsafeUrlError) return true;
    current = current.cause;
  }
  return false;
}
