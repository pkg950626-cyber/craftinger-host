import multer from 'multer';
import path from 'node:path';
import { randomToken } from './crypto.js';
import { UPLOAD_DIR } from '../db.js';

const ALLOWED = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.pdf', '.txt', '.log', '.zip']);

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const safe = ALLOWED.has(ext) ? ext : '.bin';
    cb(null, `${Date.now()}-${randomToken(8)}${safe}`);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 4 * 1024 * 1024, files: 4 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    if (!ALLOWED.has(ext)) return cb(new Error('Unsupported file type. Allowed: images, PDF, TXT, LOG, ZIP.'));
    cb(null, true);
  },
});

export function publicUploadUrl(filename) {
  return filename ? `/uploads/${filename}` : '';
}
