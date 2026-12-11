# Connectly REST API

JSON successes use `{ "data": ... }`. Paginated endpoints also return `meta`. Errors use `{ "error": { "message": "...", "fields": {...} } }`; field details appear when available. Empty successful updates and deletions return 204. For local client requests substitute your configured origin.

Signing in or registering sets the HTTP-only `connectly_session` cookie. Use a cookie jar for Postman and include credentials for requests from the configured browser origin. Protected requests are scoped to the user identified by the session.

## Authentication and profile

| Method | Path | Input |
| --- | --- | --- |
| POST | /api/auth/register | `name`, `email`, `password` |
| POST | /api/auth/login | `email`, `password` |
| POST | /api/auth/demo | Opens a new session and seeds 100 synthetic contacts. No request body required. |
| GET | /api/auth/me | Current profile |
| PATCH | /api/auth/me | `name` |
| PATCH | /api/auth/password | `current_password`, `password` |
| POST | /api/auth/logout | Clears the browser session |

## Contacts and categories

| Method | Path | Input |
| --- | --- | --- |
| GET | /api/contacts | `search`, `initial` (one letter A–Z, case-insensitive), `category`, `favourite` (true/false), `sort` (name/name-desc/newest/oldest), `page`, `limit` |
| GET | /api/contacts/:id | Contact ID |
| POST | /api/contacts | Contact fields |
| PUT | /api/contacts/:id | Contact fields and optional `remove_photo` |
| PATCH | /api/contacts/:id/favorite | Toggle favourite |
| DELETE | /api/contacts/:id | Contact ID |
| POST | /api/contacts/bulk-delete | Up to 100 contact IDs in `ids` |
| GET | /api/contacts/photos/:name | Authenticated image download |
| GET | /api/contacts/export | CSV download of all the user's contacts |
| POST | /api/contacts/import | Multipart UTF-8 CSV field `file` |
| GET | /api/categories | Categories and contact counts |
| POST | /api/categories | `category_name` |
| PUT | /api/categories/:id | `category_name` |
| DELETE | /api/categories/:id | Category ID |

Contact fields are `name`, `phone`, `category_id`, optional `email`, `address`, `notes`, `birthday` (YYYY-MM-DD) and `is_favourite`. Use JSON or multipart form data. For a photo use multipart field `photo` and a JPEG, PNG or WebP file up to 5 MB. Image bytes are decoded and re-encoded to WebP before storage.

List responses include `total`, `page` and `limit`. Favourites are pinned above others within the selected sort. A cross-account ID returns 404. A duplicate email, contact phone or category name returns 409, as does deleting a category still in use.

## Dashboard, reports and history

| Method | Path | Result |
| --- | --- | --- |
| GET | /api/dashboard/stats | Totals and category counts |
| GET | /api/dashboard/recent | Five newest contacts |
| GET | /api/dashboard/birthdays | Birthdays from today through the next six days |
| GET | /api/analytics | Summary, monthly additions, cumulative growth and birthdays by month |
| GET | /api/reports/:report | Live report and SQL template |
| GET | /api/activity | Paginated user history |

Report keys are `category-count`, `monthly-contacts`, `missing-email`, `stale-contacts`, `upcoming-birthdays`, `favourites`, `activity` and `active-days`. Paginated reports and history accept `page` and `limit` and return `hasMore`.

## CSV format

```csv
name,phone,email,address,category,birthday,is_favourite
Ananya Shah,9000000201,ananya@example.test,Indore,Friends,2000-11-12,true
```

Import requires all seven header names, existing category names, UTF-8 encoding and no more than 1,000 rows or 2 MB. Invalid rows and duplicate numbers roll back the whole upload. CSV export prefixes spreadsheet formula-like values with an apostrophe. Use 1/0 or true/false for favourite status.
