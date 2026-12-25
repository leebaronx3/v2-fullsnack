const { db } = require('../models');

require('../lib/migrate')()
    .then(() => console.log(`Database is up to date (${db.getDialect()})`))
    .catch(err => { console.error(err); process.exitCode = 1; })
    .finally(() => db.close());
