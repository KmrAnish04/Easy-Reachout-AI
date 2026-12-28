import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { Agent, fetch as undiciFetch, RequestInit } from 'undici';
import { HostResolver } from '../credentials/host-resolver';
import { assertSafeUrl, publicOnlyLookup } from '../credentials/safe-url';

const MAX_RESPONSE_BYTES = 10 * 1024 * 1024;

/**
 * The `fetch` that provider SDKs use for model calls. Like `ProviderHttp`, it
 * allows https and public addresses only, checked again when connecting, and
 * follows no redirects.
 */
@Injectable()
export class ProviderFetch implements OnModuleDestroy {
  private readonly agent: Agent;

  constructor(private readonly hosts: HostResolver) {
    this.agent = new Agent({
      connect: { lookup: publicOnlyLookup(hosts.resolve) },
      maxResponseSize: MAX_RESPONSE_BYTES,
    });
  }

  fetch: typeof globalThis.fetch = async (input, init) => {
    const url = new URL(input instanceof Request ? input.url : input);
    // Sockets skip the lookup when the host is an IP address, so check here too.
    await assertSafeUrl(url.origin, this.hosts.resolve);

    // The same API as the built-in fetch, but with its own copy of the types.
    const response = await undiciFetch(url, {
      ...(init as RequestInit),
      redirect: 'error',
      dispatcher: this.agent,
    });
    return response as unknown as Response;
  };

  async onModuleDestroy() {
    await this.agent.destroy();
  }
}
