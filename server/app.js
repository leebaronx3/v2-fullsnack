const path = require('path');
const express = require('express');
const cookieParser = require('cookie-parser');
const cors = require('cors');
const helmet = require('helmet');
const logger = require('morgan');
const multer = require('multer');
const { UniqueConstraintError } = require('sequelize');

const { HttpError } = require('./lib/http');
const { loadUser } = require('./lib/auth');
const { discardUploads } = require('./lib/uploads');

const app = express();
const origins = (process.env.CLIENT_ORIGINS || 'http://localhost:3000').split(',').map(o => o.trim());

// Number of proxies in front of the server. Needed for rate limiting by the visitor's real address.
app.set('trust proxy', Number(process.env.TRUST_PROXY || 0));
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));
app.use(cors({ origin: origins, credentials: true }));
if (process.env.NODE_ENV !== 'test') app.use(logger('dev'));

app.use('/public', express.static(path.join(__dirname, 'public'), { maxAge: '7d' }));

app.use('/api', express.json({ limit: '100kb' }), cookieParser(), loadUser);
app.use('/api/lookups', require('./routes/lookups'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/me', require('./routes/me'));
app.use('/api/projects', require('./routes/projects'));
app.use('/api/projects', require('./routes/builds'));
app.use('/api/builds', require('./routes/cheers'));
app.use('/api/combos', require('./routes/combos'));
app.use('/api/search', require('./routes/search'));
app.use('/api', require('./routes/forum'));

app.use((req, res, next) => next(new HttpError(404, 'Not found')));

app.use(async (err, req, res, next) => {
    // A rejected form must not leave its files behind.
    await discardUploads(req);
    if (res.headersSent) return next(err);
    if (err instanceof HttpError) {
        return res.status(err.status).json({ message: err.message, fields: err.fields });
    }
    if (err instanceof multer.MulterError) {
        const message = err.code === 'LIMIT_FILE_SIZE' ? 'Files can be up to 20 MB' : 'Too many files, or an unexpected file';
        return res.status(400).json({ message });
    }
    if (err instanceof UniqueConstraintError) return res.status(409).json({ message: 'That already exists' });
    if (err.status >= 400 && err.status < 500) return res.status(err.status).json({ message: 'The request could not be read' });
    console.error(err);
    res.status(500).json({ message: 'Something went wrong on the server. Try again in a moment.' });
});

module.exports = app;
