# Connectly viva and demonstration

## Five-minute demo

| Time | Action |
| --- | --- |
| 0:00–0:40 | Register, show the five categories, sign out and sign back in. |
| 0:40–1:35 | Add a synthetic contact. Show validation with an invalid mobile number, correct it, set a birthday and save. |
| 1:35–2:25 | Search for the contact, filter by category, open its details, edit it and star it. Open Favourites. |
| 2:25–3:15 | Try deleting the category while it is in use. Delete the contact through the confirmation dialog, then locate its retained event in Activity History. |
| 3:15–4:15 | Sign in to the seeded account. Show the category chart, birthday card, contact counts and live reports. Open Show SQL on a report. |
| 4:15–5:00 | In Workbench, show the composite foreign key, run the category-count procedure and compare the two EXPLAIN plans. |

Run the walkthrough once against the seeded instance and record it locally as a backup for the presentation.

## Questions and answers

**Why normalise the database?**  
Each table describes a distinct entity. Moving user names and category labels to their respective tables prevents update anomalies. The approved composite contact FK stores the owner ID alongside the category ID so MySQL can enforce ownership.

**Why CASCADE for a user and RESTRICT for a category?**  
Deleting a user removes all data they own. Deleting a category with contacts would break mandatory category assignment, so MySQL rejects it until the contacts move or are deleted.

**Why is the foreign key composite?**  
A valid category ID alone could point at another user's category. The reference requires an existing pair of category ID and user ID.

**Why don't log contact IDs have a foreign key?**  
A deletion log needs to retain the original contact ID and name after the contact row is gone. A user ownership FK still removes logs when the owning account is deleted.

**Why use these indexes?**  
Owner-plus-name can serve an owner-scoped prefix search. Owner-plus-birthday and owner-plus-creation support date lookups. Category and owner indexes support the composite join and integrity checks.

**How does password authentication work?**  
bcrypt compares the submitted password with its stored hash. The server signs an expiring JWT and sends it in an HTTP-only cookie. Changing the password invalidates tokens tied to the previous hash.

**How does the API protect SQL queries?**  
mysql2 binds user inputs to placeholders. Contact operations use the authenticated owner's ID. The sort choice is resolved through a server-side allowlist before constructing the final SQL.

**How do DELETE and TRUNCATE differ?**  
DELETE can target selected rows, is transactional for InnoDB and invokes DELETE triggers for direct deletions. TRUNCATE is DDL with an implicit commit, clears the whole table and does not invoke DELETE triggers.

**What does the transaction guarantee?**  
All validated CSV inserts commit together. If a later row fails, the earlier contact rows and their trigger-generated log rows roll back too.

**Why store a path for photos?**  
The database stores a short reference. The server validates, re-encodes and stores binary data in its upload folder and checks ownership before serving the file.

**Why use a trigger for birthdays?**  
The rule depends on the current date, which MySQL does not allow inside CHECK expressions. Both relevant triggers enforce the rule for direct SQL and application writes.

**What is the difference between the view and the procedure?**  
The view can be queried like a relation and exposes joined contact and category columns. The procedure takes an owner ID and returns grouped counts.
