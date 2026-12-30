import { mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { createServer, type AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';

declare global {
  var e2eDatabase: { db: PGlite; server: PGLiteSocketServer } | undefined;
}

const MIGRATIONS_DIR = join(__dirname, '../prisma/migrations');

function findFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const probe = createServer();
    probe.once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });
}

async function applyMigrations(db: PGlite): Promise<void> {
  const folders = readdirSync(MIGRATIONS_DIR, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
  for (const folder of folders) {
    await db.exec(readFileSync(join(MIGRATIONS_DIR, folder, 'migration.sql'), 'utf8'));
  }
}

export = async function globalSetup(): Promise<void> {
  const db = await PGlite.create();
  await applyMigrations(db);

  const port = await findFreePort();
  const server = new PGLiteSocketServer({ db, port, host: '127.0.0.1', maxConnections: 10 });
  await server.start();

  globalThis.e2eDatabase = { db, server };
  process.env.DATABASE_URL = `postgresql://postgres:postgres@127.0.0.1:${port}/postgres?connection_limit=1&pgbouncer=true`;
  process.env.UPLOADS_DIR = mkdtempSync(join(tmpdir(), 'toast-uploads-'));
};
