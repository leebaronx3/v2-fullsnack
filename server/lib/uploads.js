const crypto = require('crypto');
const fs = require('fs/promises');
const path = require('path');
const multer = require('multer');
const { HttpError } = require('./http');

const FILES_DIR = path.join(__dirname, '..', 'public', 'files');
const MB = 1024 * 1024;

// SVG is left out on purpose: it can carry scripts.
const IMAGE = { extensions: ['.png', '.jpg', '.jpeg', '.webp', '.gif'], hint: 'Images must be PNG, JPG, WebP or GIF' };
const ARCHIVE = { extensions: ['.zip', '.rar', '.7z'], hint: 'Assets must be a ZIP, RAR or 7z file' };
const RULES = { profileImg: IMAGE, pictures: IMAGE, assets: ARCHIVE };

const upload = multer({
    storage: multer.diskStorage({
        destination: FILES_DIR,
        filename: (req, file, cb) => {
            const ext = path.extname(file.originalname).toLowerCase();
            const base = path.basename(file.originalname, path.extname(file.originalname))
                .replace(/[^a-zA-Z0-9-]+/g, '-').slice(0, 40) || 'file';
            cb(null, `${Date.now()}${crypto.randomBytes(6).toString('hex')}_${base}${ext}`);
        }
    }),
    limits: { fileSize: 20 * MB, files: 11 },
    fileFilter: (req, file, cb) => {
        const rule = RULES[file.fieldname];
        const ok = rule && rule.extensions.includes(path.extname(file.originalname).toLowerCase());
        cb(ok ? null : new HttpError(400, rule ? rule.hint : 'Unexpected file'), Boolean(ok));
    }
});

const SIGNATURES = {
    '.png': b => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
    '.jpg': b => b[0] === 0xff && b[1] === 0xd8,
    '.jpeg': b => b[0] === 0xff && b[1] === 0xd8,
    '.gif': b => b.subarray(0, 3).toString() === 'GIF',
    '.webp': b => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP'
};

const uploadedFiles = req => Object.values(req.files || {}).flat();
const discardUploads = req => Promise.all(uploadedFiles(req).map(f => fs.unlink(f.path).catch(() => {})));

// The extension is only a claim, so check that each image really starts like one.
async function checkImages(req, res, next) {
    try {
        for (const file of uploadedFiles(req)) {
            const check = SIGNATURES[path.extname(file.filename)];
            if (!check) continue;
            const handle = await fs.open(file.path);
            const { buffer } = await handle.read(Buffer.alloc(12), 0, 12, 0);
            await handle.close();
            if (!check(buffer)) throw new HttpError(400, `${file.originalname} is not a valid image`);
        }
        next();
    } catch (err) {
        next(err);
    }
}

const accept = fields => [upload.fields(fields), checkImages];
const storedPath = file => `files/${file.filename}`;

async function removeStored(src) {
    if (!src || !src.startsWith('files/')) return;
    await fs.unlink(path.join(FILES_DIR, path.basename(src))).catch(() => {});
}

module.exports = { FILES_DIR, accept, storedPath, removeStored, discardUploads };
