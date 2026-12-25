import path from 'node:path';
import { Sequelize } from 'sequelize';

const { DB_NAME, DB_USER, DB_PASSWORD, DB_HOST, DB_PORT, SQLITE_FILE } = process.env;

// MySQL when DB_NAME is set, otherwise a local SQLite file so the project runs with no setup.
export const db = DB_NAME
  ? new Sequelize(DB_NAME, DB_USER ?? '', DB_PASSWORD, {
      host: DB_HOST || 'localhost',
      port: Number(DB_PORT || 3306),
      dialect: 'mysql',
      logging: false,
      pool: { max: 5, min: 0, acquire: 30000, idle: 10000 },
    })
  : new Sequelize({
      dialect: 'sqlite',
      storage: SQLITE_FILE || path.join(import.meta.dirname, '..', 'dev.sqlite'),
      logging: false,
      // One connection: an in-memory database only exists inside its own connection.
      pool: { max: 1, min: 1, idle: 2 ** 30 },
    });
