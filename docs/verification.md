# Verification and screenshots

## Executed checks

Connectly was tested on Windows with Node.js 22.19, MySQL Community Server 8.0.46 and Chromium via Playwright. The application used an isolated MySQL instance and synthetic accounts.

| Check | Input and expected result | Observed result |
| --- | --- | --- |
| Workbench-compatible schema | Install the schema on a fresh MySQL instance | Four tables, one view, one procedure and six triggers created |
| Registration and login | New user receives five categories. Invalid and expired sessions are rejected. | Passed |
| One-click demo API | Start two demo sessions. Check that each contains 100 unique Indian-format phone numbers and that contact changes stay within the signed-in demo. | Passed |
| MySQL integrity | Invalid phone, invalid email, future birthday, null category and foreign category all fail. | Passed |
| Contact CRUD | Create, update and read a contact. Scope detail, list, edits, favourites and deletion by owner. | Passed |
| Category deletion restriction | Category with contacts returns a clear conflict. | Passed |
| Photo uploads | Invalid bytes and oversize files are rejected. A valid upload is re-encoded and scoped to the owner. | Passed |
| SQL reports and indexes | Read the view, call the procedure, verify indexes and query analytics and all eight reports. | Passed |
| Atomic CSV import and bulk delete | Later invalid records or a foreign contact cause the whole operation to roll back. | Passed |
| Activity log | MySQL records insert, update and delete. Deleted contact history remains readable. | Passed |
| Account changes and cascades | Change the password, reject the previous JWT, clear the session and cascade deletion of a test user. | Passed |
| Least-privilege setup | Apply the application grants and register, create a contact, call the procedure and read activity. | Passed |
| Seed and EXPLAIN | Create 50 synthetic contacts and compare the two query plans. | Passed. See the measured plans in the project report. |
| Desktop browser workflow | Register, validate a form, create, search, filter, star, edit, delete, view reports and change settings. | Passed |
| Seeded browser workflow | Open the one-click demo. Verify the recent contacts table, the contact columns, charts, global search, sorting and pagination. | Passed |
| Responsive browser workflow | Check desktop at 1440 px, laptop at 1024 px, tablets at 820 px and 640 px, and phones at 390 px and 320 px. Verify the mobile menu, one-column form and contact actions. | Passed |
| Scroll and reduced motion | Use Back to top on analytics and check that the charts render with reduced motion enabled. | Passed |
| Live browser contact tools | Import and export a CSV, preview and save a contact photo, then select and delete the imported record. | Passed |
| Production build | Build the code-split React application with Vite. | Passed |
| Running workspace preview | Use **Try demo account** through Express on port 4000 and Vite on port 5173. | Passed. Both opened separate workspaces with 100 contacts. |

## Phase record

| Phase | Files and implementation | Verification |
| --- | --- | --- |
| 1. Specification | Recorded the four-table mapping and birthday rule in the project report. | Read all six pages of the supplied plan. |
| 2. SQL | Added `database/schema.sql`, `app-user.sql`, `seed-contacts.sql`, `seed.js`, `reports.sql` and `explain.sql`. | Applied the schema, ran the seed and examples, and captured both plans on MySQL 8.0.46. |
| 3. Backend | Added `server/config/db.js`, `server/app.js`, `server/server.js` and `.env.example`. | Connected to MySQL using the generated application account. |
| 4. Authentication | Added the auth controller, middleware and routes. | Verified registration, login, expired sessions and password changes. |
| 5. Contacts and categories | Added the controllers and shared contact-data service. | Verified CRUD, user ownership, category constraints and paging. |
| 6. Design system | Added the common components, layout and stylesheet under `src/`. | Checked desktop and mobile screenshots. |
| 7. Application pages | Added routes in `src/App.jsx` and all screens under `src/pages/`. | Navigated the screens in the browser workflows. |
| 8. Integration | Added `src/services/api.js`, the context provider and resource hooks. | Browser actions changed data through Express and MySQL. |
| 9. Analytics and reports | Added the report controller, report service and chart components. | Executed all eight reports and checked the seeded charts. |
| 10. Photos and CSV | Added the upload service and contact controller operations. | Verified format and size checks, photo ownership, CSV rollback and bulk delete. |
| 11. Motion and responsive UI | Applied compact responsive layouts and short transitions to pages, dialogs, menus and notifications. | Checked desktop, laptop, tablet and phone widths. |
| 12. Testing | Added the Node API tests and Playwright workflows under `tests/`. | Nine API/database scenarios and two browser workflows passed. |
| 13. Documentation | Added the README, project report, API reference, viva notes and screenshots. | Checked the report links and reviewed the dashboard at desktop and mobile widths. |

## Screenshots

- [Sign in](screenshots/login.png)
- [Dashboard](screenshots/dashboard.png)
- [Contacts table](screenshots/contacts.png)
- [Favourites](screenshots/favourites.png)
- [Add contact](screenshots/add-contact.png)
- [Contact details](screenshots/contact-details.png)
- [Edit contact](screenshots/edit-contact.png)
- [Delete confirmation](screenshots/delete-contact.png)
- [Analytics](screenshots/analytics.png)
- [Reports](screenshots/reports.png)
- [Activity history](screenshots/activity.png)
- [Mobile dashboard](screenshots/mobile-dashboard.png)
