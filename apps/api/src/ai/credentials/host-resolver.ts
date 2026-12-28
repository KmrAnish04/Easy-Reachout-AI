import { Injectable } from '@nestjs/common';
import { LookupAddress } from 'dns';
import { lookup } from 'dns/promises';

/** DNS lookups for provider URLs. A class so tests can replace it. */
@Injectable()
export class HostResolver {
  resolve = (hostname: string): Promise<LookupAddress[]> =>
    lookup(hostname, { all: true });
}
