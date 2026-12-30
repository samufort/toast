import { rmSync } from 'node:fs';

export = async function globalTeardown(): Promise<void> {
  await globalThis.e2eDatabase?.server.stop();
  await globalThis.e2eDatabase?.db.close();
  if (process.env.UPLOADS_DIR) rmSync(process.env.UPLOADS_DIR, { recursive: true, force: true });
};
