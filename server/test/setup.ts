// Runs before the app is loaded, because the app reads its settings on import.
process.env.NODE_ENV = 'test';
process.env.SQLITE_FILE = ':memory:';
// TEST_DB_NAME runs the same tests on an empty MySQL database.
process.env.DB_NAME = process.env.TEST_DB_NAME ?? '';
process.env.AUTH_RATE_LIMIT = '1000';
