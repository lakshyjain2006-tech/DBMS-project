# Connectly

Connectly is a private address book backed by MySQL. It includes contact and category management, birthday reminders, favourites, analytics, activity history, image uploads and transactional CSV tools.

## Run locally

Required software is Node.js 22.12+ with npm and MySQL 8.0.16+. MySQL Workbench is optional. This project was exercised with MySQL 8.0.46.

1. In MySQL Workbench, connect with an administrator account and run [database/schema.sql](database/schema.sql) against a fresh instance or a fresh `connectly` schema. This script creates the four tables, view, procedure and triggers. Its DDL is intended for first-time setup.
2. Run [database/app-user.sql](database/app-user.sql) in the same administrator session. MySQL returns a generated database password. Use it only for the application's `DB_PASSWORD`. On MySQL 8.0.16 or 8.0.17, create the same account with a password through Workbench, then run the GRANT statements. [MySQL random password support](https://dev.mysql.com/doc/refman/8.0/en/password-management.html)
3. Install dependencies and create your local configuration.

   ```powershell
   npm.cmd ci
   Copy-Item .env.example .env
   node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
   ```

   Put the generated JWT secret and MySQL application password into `.env`. Quote environment values containing spaces or `#`. Configure `APP_ORIGIN` as a comma-separated list of frontend origins. A loopback origin also allows `localhost`, `127.0.0.1`, and `[::1]` on the same protocol and port.
4. Start Express and Vite.

   ```powershell
   npm.cmd run dev
   ```

   Open [http://localhost:5173](http://localhost:5173) and register. MySQL creates the five default categories.

To serve the production build from Express, run `npm.cmd run build` then `npm.cmd start`. For the default single-port deployment, set `APP_ORIGIN=http://127.0.0.1:4000` and open that origin. Behind HTTPS, set `COOKIE_SECURE=true`, set `APP_ORIGIN` to the public HTTPS origin, and configure `TRUST_PROXY_HOPS` according to the actual proxy topology. For a remote database, set `DB_SSL_CA` to its trusted CA certificate file and connect using the hostname on its certificate. On loopback, `DB_SERVER_PUBLIC_KEY` can pin the server's authentication key. Persist MySQL and the upload directory together.

## Demo data

Choose **Try demo account** on the sign-in page to open a fresh workspace with 100 editable synthetic Indian contacts. Each demo gets its own session and data. Starting another demo creates a fresh workspace.

For a reusable local demo login, set `DEMO_PASSWORD` to a password with at least eight characters, a letter and a number. Optionally set `DEMO_EMAIL` to override `demo@example.test`. Run `npm.cmd run seed` once, then sign in with that account. It adds 50 contacts. Choose a distinct demo email for another run. For a Workbench-only seed, register a fresh account, set `@demo_owner` to its `user_id`, set `@demo_limit` to 50 or 100, and run [database/seed-contacts.sql](database/seed-contacts.sql).

## Windows workspace preview

When this workspace includes `.mysql-test/instance` and `.env`, its preview uses a separate MySQL instance on loopback port 33306. Open [http://127.0.0.1:4000](http://127.0.0.1:4000) and register or sign in with the seed account listed in `runtime-logs/demo-login.txt`. If the preview is already running, open the URL directly.

After restarting Windows, run these commands from this folder to start the preview:

```powershell
$mysqlData = (Resolve-Path '.mysql-test\instance').Path
$mysqlLog = Join-Path (Get-Location) 'runtime-logs\mysql-preview.log'
$mysqlArgs = @('--no-defaults', ('"--datadir=' + $mysqlData + '"'), '--port=33306',
  '--bind-address=127.0.0.1', '--mysqlx=0', ('"--log-error=' + $mysqlLog + '"'))
Start-Process -FilePath (Get-Command mysqld).Source -ArgumentList $mysqlArgs -WindowStyle Hidden
```

When the latest startup entry in `runtime-logs/mysql-preview.log` shows that MySQL is ready for connections, run `npm.cmd start`.

## Verification

Use an isolated MySQL instance and a test account with delete access on `User` so the test runs can clean up their synthetic accounts. Set `DB_HOST`, `DB_PORT`, `DB_USER` and `DB_PASSWORD` for that instance.

```powershell
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:browser
```

Set `BROWSER_CHANNEL=chrome` to use an installed Chrome. Set `CONNECTLY_SCREENSHOTS=docs/screenshots` to capture the browser test screenshots.

## Project materials

- [Project report and ER diagram](docs/project-report.md)
- [REST API and CSV format](docs/api.md)
- [Viva and five-minute demo](docs/viva.md)
- [Test results and screenshots](docs/verification.md)
