import { mkdir, readFile, writeFile, unlink } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join, resolve } from 'node:path';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import sharp from 'sharp';
import { HttpError } from '../utils/http.js';

const directory = resolve(process.env.UPLOAD_DIR || 'server/uploads');
const pattern = /^[a-f\d-]{36}\.webp$/;
const accepted = new Set(['jpeg', 'png', 'webp']);
const prefix = '/api/contacts/photos/';
const bucket = process.env.PHOTO_BUCKET;
const storage = bucket ? new S3Client({
  region: process.env.AWS_REGION || process.env.AWS_DEFAULT_REGION,
  forcePathStyle: process.env.AWS_S3_URL_STYLE === 'path',
  requestChecksumCalculation: 'WHEN_REQUIRED',
  responseChecksumValidation: 'WHEN_REQUIRED',
}) : null;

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
  if (storage) {
    await storage.send(new PutObjectCommand({ Bucket: bucket, Key: name, Body: bytes, ContentType: 'image/webp' }));
  } else {
    await mkdir(directory, { recursive: true });
    await writeFile(join(directory, name), bytes, { flag: 'wx' });
  }
  return prefix + name;
}

export function photoUrl(name) {
  return pattern.test(name) ? prefix + name : null;
}

export async function readPhoto(name) {
  try {
    if (!storage) return await readFile(join(directory, name));
    const { Body } = await storage.send(new GetObjectCommand({ Bucket: bucket, Key: name }));
    return Buffer.from(await Body.transformToByteArray());
  } catch (error) {
    if (error.code === 'ENOENT' || error.name === 'NoSuchKey') throw new HttpError(404, 'Photo not found.');
    throw error;
  }
}

export async function discardPhoto(url) {
  const name = url?.startsWith(prefix) && url.slice(prefix.length);
  if (!name || !pattern.test(name)) return;
  try {
    if (!storage) await unlink(join(directory, name));
    else await storage.send(new DeleteObjectCommand({ Bucket: bucket, Key: name }));
  } catch (error) {
    if (error.code !== 'ENOENT') console.warn('Unable to remove unused upload:', error.code || error.name);
  }
}
