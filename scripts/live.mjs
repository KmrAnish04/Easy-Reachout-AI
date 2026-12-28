/**
 * Runs the live copy of the app: the one with your real data. Use it only in
 * the live folder, never where you develop.
 *
 *   pnpm live:update v1.0.0   back up, switch to that version, build, restart
 *   pnpm live:start           start the API and the web app
 *   pnpm live:stop            stop them
 *   pnpm live:backup          save a copy of the database
 *
 * To go back to an older version, run live:update with that version. This
 * changes the code only: database changes stay.
 *
 * Uses only what comes with Node, so it works before `pnpm install`.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import {
  closeSync,
  existsSync,
  mkdirSync,
  openSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { parseEnv } from 'node:util';

const root = resolve(import.meta.dirname, '..');
const apiDir = join(root, 'apps/api');
const webDir = join(root, 'apps/web');
const logsDir = join(root, 'logs');
const pidFile = join(logsDir, 'live.json');

const VERSION = /^v\d+\.\d+\.\d+$/;
const BACKUP_NAME = /^easyreachout-[\dT-]+Z\.dump$/;
const BACKUPS_KEPT = 30;
// pg_dump must not be older than the database server.
const PG_IMAGE = 'postgres:17-alpine';
const EMPTY_DATABASE = 3;
const DUMP = `
  tables=$(psql "$BACKUP_URL" -Atc "select to_regclass('public._prisma_migrations')") || exit 1
  [ -n "$tables" ] || exit ${EMPTY_DATABASE}
  pg_dump "$BACKUP_URL" --format=custom --no-owner --no-acl --schema=public --extension=citext
`;

class LiveError extends Error {}

function readEnv(file) {
  if (!existsSync(file)) {
    throw new LiveError(`${file} is missing. Create it from its example file.`);
  }
  return parseEnv(readFileSync(file, 'utf8'));
}

/** Reads the settings, and refuses to run in a development folder. */
function loadSettings() {
  const api = readEnv(join(apiDir, '.env'));
  const web = readEnv(join(webDir, '.env.local'));

  if (api.NODE_ENV !== 'production') {
    throw new LiveError(
      'This is not the live folder: NODE_ENV in apps/api/.env is not ' +
        '"production".',
    );
  }
  for (const name of ['DATABASE_URL', 'PORT', 'FRONTEND_URL']) {
    if (!api[name]) throw new LiveError(`Set ${name} in apps/api/.env.`);
  }

  const apiPort = Number(api.PORT);
  const webPort = Number(new URL(api.FRONTEND_URL).port);
  if (!webPort) {
    throw new LiveError(
      'FRONTEND_URL in apps/api/.env needs a port, such as ' +
        'http://jobs.localhost:3100.',
    );
  }
  // Otherwise the live pages would save your jobs in the development app.
  if (Number(new URL(web.NEXT_PUBLIC_API_URL ?? 'http://x').port) !== apiPort) {
    throw new LiveError(
      `NEXT_PUBLIC_API_URL in apps/web/.env.local must use port ${apiPort}, ` +
        'the PORT in apps/api/.env.',
    );
  }
  return { databaseUrl: api.DATABASE_URL, apiPort, webPort };
}

function git(...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8' }).trim();
}

/** Only call this with fixed text: it goes through a shell. */
function pnpm(command) {
  console.log(`\n> pnpm ${command}`);
  const { status } = spawnSync(`pnpm ${command}`, {
    cwd: root,
    shell: true,
    stdio: 'inherit',
  });
  if (status !== 0) throw new LiveError(`"pnpm ${command}" failed.`);
}

// --- Backup ---------------------------------------------------------------

function backup({ databaseUrl }) {
  // These are Prisma's own settings, which pg_dump refuses.
  const url = new URL(databaseUrl);
  for (const name of [...url.searchParams.keys()]) {
    if (!name.startsWith('ssl')) url.searchParams.delete(name);
  }
  // Inside a container, localhost is the container itself.
  if (['localhost', '127.0.0.1'].includes(url.hostname)) {
    url.hostname = 'host.docker.internal';
  }

  const dir =
    process.env.LIVE_BACKUP_DIR ??
    join(process.env.OneDrive ?? homedir(), 'EasyReachOut-backups');
  mkdirSync(dir, { recursive: true });
  const time = new Date().toISOString().replace(/\.\d+/, '').replace(/:/g, '-');
  const file = join(dir, `easyreachout-${time}.dump`);
  const partial = `${file}.partial`;

  console.log('Backing up the database...');
  const output = openSync(partial, 'w');
  const { status } = spawnSync(
    'docker',
    [...['run', '--rm', '-e', 'BACKUP_URL', PG_IMAGE, 'sh', '-c'], DUMP],
    {
      // Passed this way, the password isn't visible in the process list.
      env: { ...process.env, BACKUP_URL: url.href },
      stdio: ['ignore', output, 'inherit'],
    },
  );
  closeSync(output);
  if (status === EMPTY_DATABASE) {
    rmSync(partial);
    console.log('The database is still empty, so there is nothing to back up.');
    return;
  }
  if (status !== 0 || statSync(partial).size === 0) {
    rmSync(partial, { force: true });
    throw new LiveError(
      'The backup failed. Check that Docker Desktop is running and that ' +
        'DATABASE_URL is right.',
    );
  }
  renameSync(partial, file);
  console.log(`Saved ${file}`);

  const old = readdirSync(dir)
    .filter((name) => BACKUP_NAME.test(name))
    .sort()
    .slice(0, -BACKUPS_KEPT);
  for (const name of old) rmSync(join(dir, name));
}

// --- Start and stop -------------------------------------------------------

/** The process listening on a port, or null. */
function listenerOn(port) {
  if (process.platform === 'win32') {
    const lines = execFileSync('netstat', ['-ano', '-p', 'TCP'], {
      encoding: 'utf8',
    }).concat(
      execFileSync('netstat', ['-ano', '-p', 'TCPv6'], { encoding: 'utf8' }),
    );
    for (const line of lines.split('\n')) {
      // Protocol, local address, remote address, state, process id. The state
      // is translated on some computers, but a listener's remote port is 0.
      const [, local, remote, , pid] = line.trim().split(/\s+/);
      if (local?.endsWith(`:${port}`) && remote?.endsWith(':0')) {
        return Number(pid);
      }
    }
    return null;
  }
  const { stdout } = spawnSync('lsof', ['-ti', `tcp:${port}`, '-sTCP:LISTEN'], {
    encoding: 'utf8',
  });
  return Number(stdout?.split('\n')[0]) || null;
}

function savedPids() {
  return existsSync(pidFile) ? JSON.parse(readFileSync(pidFile, 'utf8')) : {};
}

/**
 * Stops only what `start` started. After a restart of the computer another
 * program can have the saved process id, so it must also be on our port.
 */
async function stop({ apiPort, webPort }) {
  const saved = savedPids();
  for (const [name, port] of [
    ['api', apiPort],
    ['web', webPort],
  ]) {
    const pid = listenerOn(port);
    if (pid === null) continue;
    if (pid !== saved[name]) {
      throw new LiveError(
        `Port ${port} is used by process ${pid}, which this script didn't ` +
          'start. Close that program first.',
      );
    }
    process.kill(pid);
    for (let tries = 0; listenerOn(port) !== null; tries++) {
      if (tries === 20) throw new LiveError(`Could not stop the ${name}.`);
      await sleep(250);
    }
    console.log(`Stopped the ${name}.`);
  }
  rmSync(pidFile, { force: true });
}

function launch(name, cwd, args) {
  const log = openSync(join(logsDir, `${name}.log`), 'a');
  const child = spawn(process.execPath, args, {
    cwd,
    detached: true, // keeps running after this script ends
    stdio: ['ignore', log, log],
    windowsHide: true,
  });
  child.unref();
  closeSync(log);
  return child.pid;
}

async function waitFor(name, url) {
  const deadline = Date.now() + 60_000;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (response.ok) return;
    } catch {
      // Not up yet.
    }
    await sleep(500);
  }
  throw new LiveError(`The ${name} didn't start. See logs/${name}.log.`);
}

async function start(settings) {
  const { apiPort, webPort } = settings;
  await stop(settings);
  mkdirSync(logsDir, { recursive: true });

  const pids = {
    api: launch('api', apiDir, ['dist/main.js']),
    web: launch('web', webDir, [
      'node_modules/next/dist/bin/next',
      'start',
      '-p',
      String(webPort),
    ]),
  };
  writeFileSync(pidFile, JSON.stringify(pids));

  // /health also checks the database.
  await waitFor('api', `http://localhost:${apiPort}/health`);
  await waitFor('web', `http://localhost:${webPort}/login`);
  console.log(`\nThe live app is running on port ${webPort}.`);
}

// --- Update ---------------------------------------------------------------

async function update(settings, version) {
  if (!VERSION.test(version ?? '')) {
    throw new LiveError('Say which version, such as: pnpm live:update v1.0.0');
  }
  if (git('status', '--porcelain', '--untracked-files=no')) {
    throw new LiveError('Files here were changed. Undo that first: git status');
  }
  git('fetch', '--tags', 'origin');
  if (!git('tag', '--list', version)) {
    throw new LiveError(`There is no version ${version} on GitHub.`);
  }

  // Everything that can fail without touching the running app comes first.
  backup(settings);
  // Windows locks files that are in use, so the app can't run while it builds.
  await stop(settings);

  try {
    git('checkout', '--quiet', '--detach', version);
    pnpm('install --frozen-lockfile');
    pnpm('--filter api prisma:generate');
    pnpm('build');
    pnpm('--filter api exec prisma migrate deploy');
    pnpm('--filter api ai:sync-catalog');
    await start(settings);
  } catch (error) {
    console.error(
      `\n${version} isn't running properly. To go back, run live:update with ` +
        'the version you had before.',
    );
    throw error;
  }
  console.log(`Updated to ${version}.`);
}

const [command, argument] = process.argv.slice(2);
const commands = { update, start, stop, backup };
try {
  if (!Object.hasOwn(commands, command ?? '')) {
    throw new LiveError('Use one of: update, start, stop, backup');
  }
  await commands[command](loadSettings(), argument);
} catch (error) {
  console.error(error instanceof LiveError ? `\n${error.message}` : error);
  process.exitCode = 1;
}
