/**
 * Manages the app's own provider keys:
 *   pnpm --filter api ai:platform-key set <provider> [--activate] [--label x]
 *   pnpm --filter api ai:platform-key activate <id>
 *   pnpm --filter api ai:platform-key list
 *   pnpm --filter api ai:platform-key revoke <id>
 */
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { parseArgs } from 'util';
import { validateEnv } from '../../config/env.validation';
import { PrismaModule } from '../../prisma/prisma.module';
import { AiCatalogRepository } from '../catalog/ai-catalog.repository';
import { AiCredentialsRepository } from '../credentials/ai-credentials.repository';
import { HostResolver } from '../credentials/host-resolver';
import { KeyCheckService } from '../credentials/key-check.service';
import { KeyVerifierService } from '../credentials/key-verifier.service';
import { ProviderHttp } from '../credentials/provider-http';
import { KeyVaultService } from '../crypto/key-vault.service';
import { scrub } from '../crypto/scrub';
import { AiRequestsRepository } from '../requests/ai-requests.repository';
import { PlatformKeyError, PlatformKeysService } from './platform-keys.service';
import { readSecret } from './read-secret';

const USAGE = `Usage:
  ai:platform-key set <provider> [--activate] [--label <name>]
  ai:platform-key activate <id>
  ai:platform-key list
  ai:platform-key revoke <id>`;

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      envFilePath: '.env',
    }),
    PrismaModule,
  ],
  providers: [
    AiCatalogRepository,
    AiCredentialsRepository,
    AiRequestsRepository,
    KeyVaultService,
    HostResolver,
    ProviderHttp,
    KeyVerifierService,
    KeyCheckService,
    PlatformKeysService,
  ],
})
class PlatformKeyCliModule {}

async function run(keys: PlatformKeysService, args: string[]): Promise<void> {
  const { values, positionals } = parseArgs({
    args,
    allowPositionals: true,
    options: { activate: { type: 'boolean' }, label: { type: 'string' } },
  });
  const [command, target, ...extra] = positionals;
  // A third word is most likely a key typed on the command line.
  if (extra.length > 0) throw new PlatformKeyError(USAGE);

  if (command === 'list' && !target) {
    const rows = await keys.list();
    if (rows.length === 0) console.log('No platform keys yet.');
    else {
      console.table(
        rows.map((k) => ({
          id: k.id,
          provider: k.providerId,
          label: k.label,
          last4: k.last4,
          status: k.status,
          active: k.isActive ? 'yes' : '',
        })),
      );
    }
  } else if (command === 'set' && target) {
    await keys.getProvider(target); // fail before asking for the key
    const apiKey = await readSecret(`API key for ${target}: `);
    if (!apiKey) throw new PlatformKeyError('No key entered');
    const saved = await keys.add(target, apiKey, values);
    console.log(
      `Saved ${saved.id} (…${saved.last4}), ` +
        (saved.isActive
          ? 'now the active key.'
          : `not active. To use it: ai:platform-key activate ${saved.id}`),
    );
  } else if (command === 'activate' && target) {
    const active = await keys.activate(target);
    console.log(`${active.id} (…${active.last4}) is now the active key.`);
  } else if (command === 'revoke' && target) {
    await keys.revoke(target);
    console.log(`${target} revoked. Its stored key is deleted.`);
  } else {
    throw new PlatformKeyError(USAGE);
  }
}

async function main() {
  const app = await NestFactory.createApplicationContext(PlatformKeyCliModule, {
    logger: ['error', 'warn'],
  });
  try {
    await run(app.get(PlatformKeysService), process.argv.slice(2));
  } finally {
    await app.close();
  }
}

main().catch((error) => {
  console.error(
    error instanceof PlatformKeyError ? error.message : scrub(error),
  );
  process.exitCode = 1;
});
