import { Injectable } from '@nestjs/common';
import { request } from 'https';
import { HostResolver } from './host-resolver';
import { publicOnlyLookup } from './safe-url';

const TIMEOUT_MS = 10_000;
const MAX_BODY_BYTES = 16 * 1024;

export interface ProviderResponse {
  status: number;
  /** Start of the body of a failed response; empty on success. */
  body: string;
}

/**
 * GET to a provider over https, with a 10-second timeout. Redirects are not
 * followed, and only public addresses are connected to.
 */
@Injectable()
export class ProviderHttp {
  constructor(private readonly hosts: HostResolver) {}

  get(url: URL, headers: Record<string, string>): Promise<ProviderResponse> {
    return new Promise((resolve, reject) => {
      const req = request(
        url,
        {
          method: 'GET',
          headers,
          agent: false, // never reuse a connection made without the check
          lookup: publicOnlyLookup(this.hosts.resolve),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        },
        (res) => {
          const status = res.statusCode ?? 0;
          if (status >= 200 && status < 300) {
            resolve({ status, body: '' });
            res.destroy();
            return;
          }

          let body = '';
          res.setEncoding('utf8');
          res.on('data', (chunk: string) => {
            if (body.length < MAX_BODY_BYTES) body += chunk;
          });
          res.on('end', () => resolve({ status, body }));
          res.on('error', reject);
        },
      );
      req.on('error', reject);
      req.end();
    });
  }
}
