# Connectly project report

## Introduction and problem statement

Personal contact details are often scattered across devices, spreadsheets and messaging apps. Connectly brings them into a searchable address book with categories, favourites and recorded changes. The project demonstrates relational modelling, database-enforced integrity, prepared SQL, reporting and transactional writes.

## Objectives and scope

Each user can manage a private contact list, upload profile images, organise contacts into categories, find upcoming birthdays and inspect history. Live analytics and reports summarise the same records used by the CRUD screens. CSV exchange supports moving basic contact details between installations.

## Requirements and architecture

A modern browser, Node.js 22.12+, npm and MySQL 8.0.16+ are required. For local development, use a 64-bit desktop with at least 4 GB of RAM and enough disk space for MySQL, Node dependencies and uploaded images. Workbench and Postman are optional.

React, Vite and Tailwind CSS handle the interface. Framer Motion animates transitions, Lucide supplies icons and Recharts renders the analytics. React Router routes between screens and Axios calls the Express REST API. Express uses bcrypt, JWT, Zod, Multer and Sharp for authentication, validation and photos. mysql2 sends prepared SQL to InnoDB. Express serves uploaded images after a scoped database lookup.

```mermaid
flowchart LR
    Browser["React browser interface"] -->|Axios REST and session cookie| Express["Express routes and controllers"]
    Express -->|mysql2 prepared statements| MySQL["MySQL tables, triggers, view and procedure"]
    Express -->|Validated image bytes| Files["Private upload folder"]
```

## ER model and relational mapping

```mermaid
erDiagram
    USER ||--o{ CATEGORY : owns
    USER ||--o{ CONTACT : owns
    USER ||--o{ ACTIVITY_LOG : owns
    CATEGORY ||--o{ CONTACT : classifies
    USER {
      int user_id PK
      string email UK
    }
    CATEGORY {
      int category_id PK
      int user_id FK
      string category_name
    }
    CONTACT {
      int contact_id PK
      int user_id FK
      int category_id FK
      string phone
    }
    ACTIVITY_LOG {
      int log_id PK
      int user_id FK
      int contact_id
      string contact_name
      string action
    }
```

The four entities map to four relations with surrogate primary keys. The owning side of each 1:N relationship is represented by a foreign key on the child. The category relationship uses both `category_id` and `user_id`, referencing a unique pair in Category. Activity_Log retains the contact's identifying values at the time of the event.

## Relational schema and data dictionary

### User

| Column | Type | Rules and meaning |
| --- | --- | --- |
| user_id | INT UNSIGNED | Identity and primary key |
| name | VARCHAR(100) | Required display name |
| email | VARCHAR(254) | Required unique address with a format CHECK |
| password | VARCHAR(60) | Required ASCII bcrypt hash with a format CHECK |
| created_at | TIMESTAMP | Set on creation |

### Category

| Column | Type | Rules and meaning |
| --- | --- | --- |
| category_id | INT UNSIGNED | Identity and primary key |
| category_name | VARCHAR(80) | Required label, unique per owner |
| user_id | INT UNSIGNED | Required FK to User with delete cascade |

### Contact

| Column | Type | Rules and meaning |
| --- | --- | --- |
| contact_id | INT UNSIGNED | Identity and primary key |
| name | VARCHAR(100) | Required display name |
| phone | VARCHAR(10) | Mobile pattern CHECK and unique per owner |
| email | VARCHAR(254) | Optional with a format CHECK |
| address | VARCHAR(255) | Optional address |
| notes | TEXT | Optional notes |
| is_favourite | BOOLEAN | Required, defaults to false and accepts 0 or 1 |
| birthday | DATE | Optional, future dates rejected on insert and update |
| photo_url | VARCHAR(255) | Optional authenticated API path |
| created_at | TIMESTAMP(6) | Defaults to creation time |
| updated_at | TIMESTAMP(6) | Defaults on insert, refreshed before update |
| user_id | INT UNSIGNED | Required FK to User with delete cascade |
| category_id | INT UNSIGNED | Required, paired with owner in the composite foreign key with delete restriction |

### Activity_Log

| Column | Type | Rules and meaning |
| --- | --- | --- |
| log_id | INT UNSIGNED | Identity and primary key |
| user_id | INT UNSIGNED | Required FK to User with delete cascade |
| contact_id | INT UNSIGNED | Required snapshot ID retained after deletion |
| contact_name | VARCHAR(100) | Required name at the time of the event |
| action | ENUM | INSERT, UPDATE or DELETE |
| action_time | TIMESTAMP(6) | Set when MySQL records the event |

## Normalization

1. **1NF.** Move repeated contacts, categories and activity events into individual rows. Attributes contain single values, such as one phone string or one birthday date.
2. **2NF.** Each relation's non-key attributes depend on its full key. The alternate keys in User, Category and Contact also identify full rows. Keep user fields with User and the category label with Category.
3. **3NF.** Remove dependencies from contact details to unrelated user or category fields by joining with their owning relations. Activity uses an event snapshot. A contact may have different names over time, so the event's contact name is determined by its event identity.

| Relation | Principal functional dependencies |
| --- | --- |
| User | `user_id → name, email, password, created_at`; `email → user_id` |
| Category | `category_id → category_name, user_id`; `(user_id, category_name) → category_id` |
| Contact | `contact_id → all contact fields`; `(user_id, phone) → contact_id` |
| Activity_Log | `log_id → user_id, contact_id, contact_name, action, action_time` |

The approved composite ownership FK requires Contact to carry both identifiers. With globally unique category IDs, the membership constraint implies `category_id → user_id` across Category and Contact. A strict normalization analysis that includes that implied dependency treats Contact as a deliberate redundancy. The composite FK enforces consistency on every write.

## SQL and CRUD

[Schema](../database/schema.sql) contains the complete SQL definitions. [Report examples](../database/reports.sql) demonstrate joins via the view, GROUP BY, a correlated NOT EXISTS and reporting date filters. The [report service](../server/services/reports.js) contains the birthday recurrence and monthly aggregation queries.

- **Create:** prepared INSERTs validate the contact, then the INSERT trigger writes a log.
- **Read:** the view joins contacts and categories using both keys. The list combines owner filtering with literal search, optional filters, an allowlisted sort and LIMIT/OFFSET.
- **Update:** the contact is locked during photo replacement, and the update trigger checks the birthday and refreshes `updated_at`.
- **Delete:** the UI asks for confirmation. The delete trigger preserves the ID and name. Bulk delete locks the selected rows and rolls back when any ID is outside the user's set.
- **Transaction:** CSV import validates and inserts every row in one transaction. A duplicate, invalid field or missing category rolls back both inserted contacts and their associated trigger records.

For relational algebra, contact selection by owner is `σ(user_id = u)(Contact)`. Missing email adds `email IS NULL` to the selection, then projects contact ID and name. Category counts group by category after an owner-scoped left join so empty categories appear.

## View, procedure and triggers

| Object | Behaviour |
| --- | --- |
| vw_contact_summary | Joins each Contact with its owning Category |
| contact_count_by_category(owner_id) | Returns one grouped count per user category |
| user_default_categories | Seeds Family, Friends, Work, College and Other after registration |
| contact_validate_birthday | Rejects future dates before INSERT |
| contact_before_update | Rejects future dates and updates the timestamp |
| contact_log_insert/update/delete | Writes the event snapshot in MySQL |

MySQL disallows `CURRENT_DATE` inside a CHECK. Both birthday triggers enforce the same business rule at write time. Manual contact changes are logged. InnoDB user cascades remove the user's existing history along with the owned rows, and cascaded foreign key actions do not fire contact triggers. [MySQL CHECK constraint rules](https://dev.mysql.com/blog-archive/mysql-8-0-16-introducing-check-constraint/)

## Indexes and measured EXPLAIN

The schema indexes `(user_id, name)`, `category_id`, `(user_id, birthday)`, `(category_id, user_id)`, `(user_id, created_at)` and `Activity_Log(user_id, action_time, log_id)`. The phone uniqueness index also supports owner and phone lookup. A leading-wildcard substring search cannot use the name portion for a range scan. The demo uses a prefix to illustrate that benefit.

| EXPLAIN on 50 rows | Access | Estimated scanned rows | Filesort | Estimated cost |
| --- | --- | ---: | --- | ---: |
| Ignore ix_contact_user_name | ALL | 50 | Yes | 10.80 |
| Index available | range | 6 | No | 1.52 |

Re-run [explain.sql](../database/explain.sql) in Workbench. Estimates vary with stored statistics and data. The test and screenshot evidence is in [verification.md](verification.md).

## Team roles, limitations and future scope

The brief assigns role areas for database, backend, frontend and testing/reporting. Individual team assignments remain open. The overview uses UTC boundaries for SQL reports. Leap-day birthdays use February 28 during non-leap years. The 90-day threshold in the stale report is fixed. CSV does not transfer images or notes. Production use requires persistent upload storage and a backup routine for both the database and images. Future work could add account recovery, adjustable reminder windows, delivery notifications and shared contact lists.

## Conclusion

The project demonstrates how a React application can use MySQL as the system of record for contact ownership, relational integrity, audit history and reports. The same SQL objects support the user-facing workflow and the DBMS demonstration.
