import {
  BadRequestException,
  Controller,
  Delete,
  Get,
  Header,
  MethodNotAllowedException,
  Post,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import { minutes, Throttle } from '@nestjs/throttler';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { Response } from 'express';
import {
  AccessTokenGuard,
  TokenRequest,
} from '../access-tokens/access-token.guard';
import { McpServerFactory } from './mcp-server.factory';
import { OriginGuard } from './origin.guard';
import { TokenThrottlerGuard } from './token-throttler.guard';

export const REQUESTS_PER_MINUTE = 60;

/**
 * The MCP endpoint for AI agents. Nothing is kept between requests, so any
 * number of API instances can serve it.
 */
@Controller('mcp')
@UseGuards(OriginGuard, AccessTokenGuard, TokenThrottlerGuard)
@Throttle({ default: { limit: REQUESTS_PER_MINUTE, ttl: minutes(1) } })
export class McpController {
  constructor(private readonly servers: McpServerFactory) {}

  @Post()
  async handle(@Req() req: TokenRequest, @Res() res: Response): Promise<void> {
    // A batch would count as one request, however many calls it holds. The
    // protocol dropped batches in 2025.
    if (Array.isArray(req.body)) {
      throw new BadRequestException('Send one message per request');
    }

    const server = this.servers.create({
      ...req.access,
      userAgent: req.get('user-agent') ?? null,
    });
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined, // no sessions
      enableJsonResponse: true,
    });
    res.on('close', () => void server.close());
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  }

  // Clients try these for streams and sessions, and expect 405 without them.
  @Get()
  @Header('Allow', 'POST')
  noStream(): never {
    throw new MethodNotAllowedException();
  }

  @Delete()
  @Header('Allow', 'POST')
  noSession(): never {
    throw new MethodNotAllowedException();
  }
}
