// The API on a fresh database with the demo data, for the browser tests.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'fullsnack-e2e-'));
process.env.SQLITE_FILE = path.join(folder, 'test.sqlite');
process.env.DB_NAME = '';
process.env.UPLOADS_DIR = path.join(folder, 'files');

const seed = spawnSync('node', ['server/scripts/seed.ts'], { stdio: 'inherit', env: process.env });
if (seed.status !== 0) process.exit(1);
await import('../server/main.ts');
