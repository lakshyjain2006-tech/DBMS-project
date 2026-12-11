import 'dotenv/config';
import jwt from 'jsonwebtoken';
import { query } from '../config/db.js';
import { HttpError } from '../utils/http.js';
import { createHash } from 'node:crypto';

const cookieName = 'connectly_session';
const duration = 60 * 60 * 12;
const issuer = 'connectly';
const cookieOptions = {
  httpOnly: true,
  secure: process.env.COOKIE_SECURE === 'true',
  sameSite: 'lax',
  path: '/api',
};
const secret = () => process.env.JWT_SECRET;
const stamp = hash => createHash('sha256').update(hash).digest('base64url');

export function createSession(res, user) {
  const token = jwt.sign({ ver: stamp(user.password) }, secret(), {
    algorithm: 'HS256', subject: String(user.user_id), issuer, expiresIn: duration,
  });
  res.cookie(cookieName, token, { ...cookieOptions, maxAge: duration * 1000 });
}
export function closeSession(res) {
  res.clearCookie(cookieName, cookieOptions);
}

export async function authenticate(req, res, next) {
  const bearer = req.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1];
  const cookie = req.headers.cookie?.split(';').map(item => item.trim()).find(item => item.startsWith(cookieName + '='));
  let claims;
  try {
    claims = jwt.verify(bearer || cookie?.slice(cookieName.length + 1), secret(), { algorithms: ['HS256'], issuer });
  } catch {
    throw new HttpError(401, 'Sign in to continue.');
  }
  const userId = Number(claims.sub);
  if (!Number.isInteger(userId) || userId < 1 || userId > 4294967295) throw new HttpError(401, 'Sign in to continue.');
  const [user] = await query('SELECT * FROM `User` WHERE user_id = ?', [userId]);
  if (!user || claims.ver !== stamp(user.password)) throw new HttpError(401, 'Sign in to continue.');
  req.user = user;
  next();
}

const loopbackHosts = ['localhost', '127.0.0.1', '[::1]'];

export function appOrigins(configured = 'http://localhost:5173,http://127.0.0.1:4000') {
  const origins = new Set();
  for (const entry of configured.split(',')) {
    const url = URL.parse(entry.trim());
    if (!url || !['http:', 'https:'].includes(url.protocol)) continue;
    origins.add(url.origin);
    if (loopbackHosts.includes(url.hostname)) {
      const port = url.port ? ':' + url.port : '';
      for (const host of loopbackHosts) origins.add(url.protocol + '//' + host + port);
    }
  }
  return origins;
}

export function checkOrigin(origins) {
  return (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    const origin = req.get('origin');
    if (origin && !origins.has(origin)) throw new HttpError(403, 'This browser origin is not allowed.');
    if (!origin && req.get('sec-fetch-site') === 'cross-site') throw new HttpError(403, 'Cross-site requests are not allowed.');
    next();
  };
}
