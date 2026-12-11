import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { appOrigins, checkOrigin } from './middleware/auth.js';
import api from './routes/api.js';
import { handleErrors, HttpError } from './utils/http.js';

export function createApp() {
  if (Buffer.byteLength(process.env.JWT_SECRET || '') < 32) throw new Error('Set JWT_SECRET to a random value with at least 32 bytes.');
  const app = express();
  const origins = appOrigins(process.env.APP_ORIGIN || undefined);
  app.disable('x-powered-by');
  if (process.env.TRUST_PROXY_HOPS) app.set('trust proxy', Number(process.env.TRUST_PROXY_HOPS));
  app.use(helmet({
    strictTransportSecurity: process.env.COOKIE_SECURE === 'true' ? undefined : false,
    contentSecurityPolicy: {
      directives: {
        'img-src': ["'self'", 'blob:', 'data:'],
        'upgrade-insecure-requests': process.env.COOKIE_SECURE === 'true' ? [] : null,
      },
    },
  }));
  app.use(cors({ origin: [...origins], credentials: true }));
  app.use('/api', checkOrigin(origins), express.json({ limit: '64kb' }), (req, res, next) => {
    res.set('Cache-Control', 'private, no-store');
    next();
  }, api, () => { throw new HttpError(404, 'API endpoint not found.'); });
  const build = resolve('dist');
  if (existsSync(resolve(build, 'index.html'))) {
    app.use(express.static(build));
    app.get('/{*path}', (req, res) => res.sendFile(resolve(build, 'index.html')));
  }
  app.use(handleErrors);
  return app;
}
