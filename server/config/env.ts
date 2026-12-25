// Loads server/.env when there is one. Import this first: other files read their settings when they load.
// Values that are already set in the environment win over the file.
import { existsSync } from 'node:fs';
import path from 'node:path';

const file = path.join(import.meta.dirname, '..', '.env');
if (existsSync(file)) process.loadEnvFile(file);
