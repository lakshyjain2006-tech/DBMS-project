import { mkdir, writeFile, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { HttpError } from '../utils/http.js';

const directory = resolve(process.env.UPLOAD_DIR || 'server/uploads');
const pattern = /^[a-f\d-]{36}\.webp$/;
const accepted = new Set(['jpeg', 'png', 'webp']);
const prefix = '/api/contacts/photos/';

export async function savePhoto(file) {
  if (!file) return null;
  let bytes;
  try {
    const image = sharp(file.buffer, { limitInputPixels: 20_000_000, failOn: 'warning' });
    const metadata = await image.metadata();
    if (!accepted.has(metadata.format) || metadata.pages > 1) throw new Error('Unsupported format');
    bytes = await image.rotate().resize({ width: 512, height: 512, fit: 'inside', withoutEnlargement: true }).webp({ quality: 84 }).toBuffer();
  } catch {
    throw new HttpError(422, 'Choose a valid JPEG, PNG or WebP image under 20 megapixels.');
  }
  const name = randomUUID() + '.webp';
  await mkdir(directory, { recursive: true });
  await writeFile(join(directory, name), bytes, { flag: 'wx' });
  return prefix + name;
}

export function photoPath(name) {
  return pattern.test(name) ? join(directory, name) : null;
}

export async function discardPhoto(url) {
  const path = url?.startsWith(prefix) && photoPath(url.slice(prefix.length));
  if (path) await unlink(path).catch(error => {
    if (error.code !== 'ENOENT') console.warn('Unable to remove unused upload:', error.code);
  });
}
