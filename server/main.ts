import './config/env.ts';

import app from './app.ts';
import { migrate } from './lib/migrate.ts';
import { db } from './models/index.ts';

const port = Number(process.env.PORT || 3100);

// The local SQLite file is set up on its own. MySQL is only changed by an explicit `npm run migrate`.
if (db.getDialect() === 'sqlite') await migrate();
else await db.authenticate();

const server = app.listen(port, (err) => {
  if (err) throw err;
  console.log(`Full Snack API on http://localhost:${port} (${db.getDialect()})`);
});

// Let requests that are already running finish before the process ends.
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close(() => db.close());
    server.closeIdleConnections();
  });
}
