import 'dotenv/config';
import { createApp } from './app.js';
import { pool } from './config/db.js';

try {
  const app = createApp();
  await pool.query('SELECT 1 FROM vw_contact_summary LIMIT 1');
  const port = Number(process.env.PORT || 4000);
  const server = app.listen(port, process.env.HOST || '127.0.0.1', () => console.log('Connectly API listening on port ' + port));
  const shutdown = () => server.close(() => pool.end());
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
} catch (error) {
  console.error('Connectly startup failed:', error.code || error.message);
  await pool.end();
  process.exitCode = 1;
}
