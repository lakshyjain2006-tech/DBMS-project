# Connectly

Connectly is a personal contact manager and DBMS project built on MySQL. Organize contacts, find people by name or first letter, and explore live reports backed by SQL views, stored procedures, and triggers.

[Quick start](#quick-start) · [Demo](#demo) · [Deployment](#deployment) · [Database design](#database-design) · [Testing](#testing)

![Connectly dashboard showing contact totals, upcoming birthdays, and category distribution](docs/screenshots/dashboard.png)

[Contact directory](docs/screenshots/contacts.png) · [Favourites](docs/screenshots/favourites.png) · [Reports](docs/screenshots/reports.png) · [Mobile dashboard](docs/screenshots/mobile-dashboard.png)

## Features

- **Contact directory** with table and grid views, search, A–Z filtering, categories, favourites, and profile photos.
- **Birthday reminders and activity history** with a seven-day birthday view and an audit log recorded by MySQL triggers.
- **Reports and analytics** with category counts, contact growth, and data-quality checks. **Live SQL Query** shows the statements and results for read-only report presets.
- **CSV import and export** with transactional imports and bulk deletion.
- **Private accounts** with bcrypt password hashing, JWT sessions, and account-scoped data. The one-click demo opens a separate workspace.

| Layer | Stack |
| --- | --- |
| Frontend | React, Vite, Tailwind CSS, Recharts |
| API | Node.js, Express, mysql2 |
| Database | MySQL |
| Tests | Node.js test runner, Playwright |

## Quick start

Use Node.js 22.12+ with npm, plus a running MySQL 8.0.16+ instance. MySQL Workbench is optional. The commands below use Windows PowerShell. On macOS or Linux, use `npm` and `npx` in place of their `.cmd` versions, and `cp` in place of `Copy-Item`.

1. **Clone and install.**

   ```powershell
   git clone https://github.com/lakshyjain2006-tech/DBMS-project.git
   cd DBMS-project
   npm.cmd ci
   ```

2. **Set up MySQL.** Connect as a MySQL administrator in Workbench or the MySQL CLI. For a new Connectly database, run [`database/schema.sql`](database/schema.sql), then [`database/app-user.sql`](database/app-user.sql). Save the generated password for `connectly_app`. On MySQL 8.0.16 or 8.0.17, create that account with a password first, then run the `GRANT` statements from `app-user.sql`. [MySQL random password support](https://dev.mysql.com/doc/refman/8.0/en/password-management.html)

3. **Configure the app.**

   ```powershell
   Copy-Item .env.example .env
   node -e "console.log(require('node:crypto').randomBytes(48).toString('base64url'))"
   ```

   Set `DB_PASSWORD` to the application account password and `JWT_SECRET` to the generated value. Quote the password if it contains spaces or `#`. The defaults use `connectly_app` and the `connectly` database at `127.0.0.1:3306`. Adjust `DB_HOST` or `DB_PORT` if your MySQL instance uses a different address.

4. **Start Connectly.**

   ```powershell
   npm.cmd run dev
   ```

   Open [http://localhost:5173](http://localhost:5173). Express runs on port 4000.

### Run the production build locally

Stop the development server first so Express can use port 4000.

```powershell
npm.cmd run build
npm.cmd start
```

Open [http://127.0.0.1:4000](http://127.0.0.1:4000). For an HTTPS deployment, set `APP_ORIGIN` to the public origin and `COOKIE_SECURE=true`. If Express runs behind a reverse proxy, set `TRUST_PROXY_HOPS` to the actual hop count. The [environment template](.env.example) lists the settings for MySQL TLS and a pinned server key.

## Demo

On the sign-in page, choose **Try demo account** to explore 100 editable synthetic Indian contacts. Each demo gets its own workspace. To start with an empty address book, create an account. MySQL adds five default categories.

For a reusable demo login, set `DEMO_PASSWORD` to a password of at least eight characters with a letter and a number, then run `npm.cmd run seed`. The script creates `demo@example.test` with 50 sample contacts. Set `DEMO_EMAIL` to choose a different address.

## Deployment

The [Dockerfile](Dockerfile) builds the React frontend and serves it alongside the API on one origin. The [Railway deployment guide](docs/deployment.md) covers private MySQL, persistent photo storage, and HTTPS settings.

## Database design

The schema has four tables. `User` owns categories, contacts, and log entries. Each `Contact` belongs to a `Category`, and a composite foreign key keeps the contact and category under the same account. Triggers populate default categories, maintain contact timestamps, and record changes in `Activity_Log`.

| SQL object | Purpose |
| --- | --- |
| `vw_contact_summary` | Joins contacts with their categories |
| `contact_count_by_category` | Returns contact counts by category for an account |
| `Activity_Log` triggers | Record contact creation, updates, and deletes |

See the [project report and ER diagram](docs/project-report.md), [SQL report examples](database/reports.sql), and [index comparison](database/explain.sql).

## Testing

Point `.env` or the environment variables at an isolated MySQL test instance with the schema installed. The test account needs permission to delete test users so the suites can clean up.

```powershell
npm.cmd test
npm.cmd run build
npx.cmd playwright install chromium
npm.cmd run test:browser
```

Set `BROWSER_CHANNEL=chrome` to use an installed Chrome instead of downloading Playwright Chromium. See the [test results and screenshots](docs/verification.md).

## Project documentation

- [REST API and CSV format](docs/api.md)
- [Viva questions and five-minute demonstration](docs/viva.md)
