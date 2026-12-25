const { HttpError } = require('./http');

// Collects every problem before failing, so a form can show them all at once.
class Validator {
    constructor(input) {
        this.input = input || {};
        this.errors = {};
        this.values = {};
    }

    text(name, { label, min = 0, max, pattern, message }) {
        const raw = this.input[name];
        const value = typeof raw === 'string' ? raw.trim() : '';
        if (value.length < min) {
            this.errors[name] = min === 1 || !value ? `${label} is required` : `${label} needs at least ${min} characters`;
        } else if (value.length > max) {
            this.errors[name] = `${label} can be up to ${max} characters`;
        } else if (value && pattern && !pattern.test(value)) {
            this.errors[name] = message;
        }
        this.values[name] = value || null;
        return this;
    }

    // Only http(s): a "javascript:" link would run code in the browser of whoever clicks it.
    url(name, label) {
        this.text(name, { label, max: 255 });
        const value = this.values[name];
        if (value && !this.errors[name]) {
            let ok = false;
            try { ok = ['http:', 'https:'].includes(new URL(value).protocol); } catch { /* not a URL */ }
            if (!ok) this.errors[name] = `${label} must start with http:// or https://`;
        }
        return this;
    }

    integer(name, { label, min = 1, max = 2 ** 31 - 1, required = false }) {
        const raw = this.input[name];
        if (raw === undefined || raw === null || raw === '') {
            if (required) this.errors[name] = `${label} is required`;
            this.values[name] = null;
            return this;
        }
        const value = Number(raw);
        if (!Number.isInteger(value) || value < min || value > max) {
            this.errors[name] = `${label} must be a whole number between ${min} and ${max}`;
        }
        this.values[name] = value;
        return this;
    }

    fail(name, message) {
        this.errors[name] = message;
        return this;
    }

    result() {
        if (Object.keys(this.errors).length) throw new HttpError(400, 'Some fields need fixing', this.errors);
        return this.values;
    }
}

const passwordRule = {
    min: 8, max: 72, pattern: /^(?=.*\d)(?=.*[a-zA-Z]).+$/, message: 'Password needs at least one letter and one number'
};

module.exports = { Validator, passwordRule };
