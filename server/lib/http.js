class HttpError extends Error {
    constructor(status, message, fields) {
        super(message);
        this.status = status;
        this.fields = fields;
    }
}

// Sends rejected promises to the error handler. Express 4 leaves the request hanging otherwise.
const route = handler => (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);

const idParam = (req, name) => {
    const value = Number(req.params[name]);
    if (!Number.isSafeInteger(value) || value < 1) throw new HttpError(404, 'Not found');
    return value;
};

module.exports = { HttpError, route, idParam };
