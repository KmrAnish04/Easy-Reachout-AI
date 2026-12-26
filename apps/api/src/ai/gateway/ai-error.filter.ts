import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { Response } from 'express';
import { AiResolveError } from '../resolver/ai-resolver';
import { AiCallError } from './call-error';

/** Turns the gateway's errors into HTTP answers. For routes that call AI. */
@Catch(AiResolveError, AiCallError)
export class AiErrorFilter implements ExceptionFilter {
  catch(error: AiResolveError | AiCallError, host: ArgumentsHost) {
    const statusCode = statusOf(error);
    const code = error instanceof AiCallError ? error.errorType : error.code;
    host
      .switchToHttp()
      .getResponse<Response>()
      .status(statusCode)
      .json({ statusCode, code, message: error.message });
  }
}

function statusOf(error: AiResolveError | AiCallError): number {
  if (error instanceof AiResolveError) {
    // Anything else is for the user to fix in their settings.
    return error.code === 'PLATFORM_DISABLED' ? 503 : 409;
  }
  switch (error.errorType) {
    case 'LIMIT_REACHED':
      return 402;
    case 'RATE_LIMIT':
      return 503;
    case 'TIMEOUT':
      return 504;
    default:
      return 502;
  }
}
