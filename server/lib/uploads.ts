import crypto from 'node:crypto';
import { mkdirSync } from 'node:fs';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { Request, RequestHandler } from 'express';
import multer from 'multer';
import { HttpError } from './http.ts';

/** Point UPLOADS_DIR at a disk that is kept between deployments. */
export const FILES_DIR = process.env.UPLOADS_DIR || path.join(import.meta.dirname, '..', 'public', 'files');
mkdirSync(FILES_DIR, { recursive: true });
const MB = 1024 * 1024;

// SVG is left out on purpose: it can carry scripts.
const IMAGE = {
  extensions: ['.png', '.jpg', '.jpeg', '.webp', '.gif'],
  hint: 'Images must be PNG, JPG, WebP or GIF',
};
const ARCHIVE = { extensions: ['.zip', '.rar', '.7z'], hint: 'Assets must be a ZIP, RAR or 7z file' };
const RULES = { profileImg: IMAGE, pictures: IMAGE, assets: ARCHIVE };
type UploadField = keyof typeof RULES;

const isUploadField = (name: string): name is UploadField => Object.hasOwn(RULES, name);

const upload = multer({
  storage: multer.diskStorage({
    destination: FILES_DIR,
    filename: (_req, file, cb) => {
      const { name, ext } = path.parse(file.originalname);
      const base = name.replace(/[^a-zA-Z0-9-]+/g, '-').slice(0, 40) || 'file';
      cb(null, `${Date.now()}${crypto.randomBytes(6).toString('hex')}_${base}${ext.toLowerCase()}`);
    },
  }),
  limits: { fileSize: 20 * MB, files: 11 },
  fileFilter: (_req, file, cb) => {
    if (!isUploadField(file.fieldname)) return cb(new HttpError(400, 'Unexpected file'));
    const { extensions, hint } = RULES[file.fieldname];
    if (!extensions.includes(path.extname(file.originalname).toLowerCase()))
      return cb(new HttpError(400, hint));
    cb(null, true);
  },
});

const isJpeg = (b: Buffer) => b[0] === 0xff && b[1] === 0xd8;
const SIGNATURES: Record<string, (start: Buffer) => boolean> = {
  '.png': (b) => b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])),
  '.jpg': isJpeg,
  '.jpeg': isJpeg,
  '.gif': (b) => b.subarray(0, 3).toString() === 'GIF',
  '.webp': (b) => b.subarray(0, 4).toString() === 'RIFF' && b.subarray(8, 12).toString() === 'WEBP',
};

export function filesIn(req: Request, field: UploadField): Express.Multer.File[] {
  return (req.files && !Array.isArray(req.files) && req.files[field]) || [];
}

const allFiles = (req: Request) => Object.keys(RULES).flatMap((f) => filesIn(req, f as UploadField));

export async function discardUploads(req: Request): Promise<void> {
  await Promise.all(allFiles(req).map((f) => fs.rm(f.path, { force: true })));
}

/** The extension is only a claim, so check that each image really starts like one. */
const checkImages: RequestHandler = async (req, _res, next) => {
  for (const file of allFiles(req)) {
    const looksRight = SIGNATURES[path.extname(file.filename)];
    if (!looksRight) continue;
    const handle = await fs.open(file.path);
    const { buffer } = await handle.read(Buffer.alloc(12), 0, 12, 0);
    await handle.close();
    if (!looksRight(buffer)) throw new HttpError(400, `${file.originalname} is not a valid image`);
  }
  next();
};

export const accept = (limits: Partial<Record<UploadField, number>>): RequestHandler[] => [
  upload.fields(Object.entries(limits).map(([name, maxCount]) => ({ name, maxCount }))),
  checkImages,
];

export const storedPath = (file: Express.Multer.File) => `files/${file.filename}`;

export async function removeStored(src: string | null | undefined): Promise<void> {
  if (src?.startsWith('files/')) await fs.rm(path.join(FILES_DIR, path.basename(src)), { force: true });
}
