import '../config/env.ts';

import { migrate } from '../lib/migrate.ts';
import { db } from '../models/index.ts';

try {
  await migrate();
  console.log(`Database is up to date (${db.getDialect()})`);
} finally {
  await db.close();
}
