# Clearpath CRM — Local SQLite Build

Clearpath CRM uses HTML, CSS, and runs on a small JavaScript server built with Node.js, connecting to the browser to SQLite.

## Requirements

- Node.js **22.13 or newer** (the built-in `node:sqlite` module is used)

## Start the application

1. Extract the complete project folder.
2. Open a terminal in the `ClearpathCRM` folder.
3. Run:

   ```bash
   node server.js
   ```

4. Keep the terminal window open while using the application.
5. Open `http://127.0.0.1:3000` in your browser.
6. Sign in using the accounts listed in `credentials.txt`.

Do **not** double-click `login.html` or `dashboard.html` for this SQL version. The pages must be opened through the local Node.js server so their JavaScript can call the database API.

## Sign in and register

Open `http://127.0.0.1:3000`. The login screen supports both **Sign in** and **Create account**.

New users can register as either **Client** or **Agent**. Public registration cannot create administrator accounts. New accounts are inserted into the SQLite `users` table immediately, and passwords are salted and hashed before storage.

## Local SQL database

The database file is created automatically at:

`data/clearpathcrm.sqlite`

It is a real SQLite database stored locally on this computer. It does not require a separate database service.

### SQL tables

| Table | Data stored |
|---|---|
| `contacts` | Leads and clients |
| `properties` | Property listings, including image references |
| `deals` | Deal pipeline and values |
| `tasks` | Tasks, priorities and due dates |
| `events` | Calendar events |
| `activity` | Dashboard activity history |
| `messages` | Internal messages and read status |
| `documents` | Uploaded documents and metadata |
| `users` | User profiles and password hashes |
| `images` | Shared property and profile image data |
| `app_meta` | Database initialization state |

Each CRM collection stores a SQL row per record. The JSON payload column preserves the complete record fields used by the existing frontend. Users and images have dedicated SQL columns.

## Role permissions

- **Client:** can browse all public Available property listings, see their own listings, post House listings (created as Available), search registered agent profiles, and use Messenger to contact agents. Clients cannot browse the agent workspace.
- **Agent:** can browse all public Available listings plus their own listings regardless of status, and only the contacts, deals, and calendar records assigned to their own username. Agents cannot edit client-owned public listings or view another agent's private client records. Agents can use Messenger with workspace accounts.
- **Admin:** can view the complete database overview and administer records and accounts.

Role permissions are checked by the Node.js API, not only by hiding interface controls. Login and registration return an in-memory session token; the browser stores that token for the current session. Restarting the local server invalidates active sessions, so users must sign in again.

## Data persistence

The JavaScript frontend calls `server.js` through local API endpoints. Additions, edits, stage changes, status changes, and deletions are written to SQLite. The dashboard reloads database data when it starts and refreshes shared data while open.

- Contacts, properties, deals, tasks, calendar events, activity, messages and documents are saved to their SQL tables.
- User creation, profile updates and password changes are saved to the `users` table.
- Property/profile image uploads and image deletion are saved to the `images` table. Image data is private to the uploading account: each user only receives and can select images they uploaded.
- Passwords are stored as salted scrypt hashes, not plaintext in the database.
- `localStorage` is used only to remember which username is signed in for the current browser session; it is not the CRM database.

## Resetting the test database

1. Stop the server with `Ctrl+C`.
2. Delete `data/clearpathcrm.sqlite` and any matching `-shm` / `-wal` files in the `data` folder.
3. Start `node server.js` again.

The server will recreate the database and one admin account. Existing records will be lost when you reset the database.

## Project structure

- `server.js` — JavaScript HTTP server, SQLite schema and API
- `package.json` — project metadata and start/check commands (no external dependencies)
- `credentials.json` — initial seed credentials, read only when the database is first created
- `credentials.txt` — readable starter account reference
- `login.html` — login page; validates credentials against SQLite
- `dashboard.html` — CRM interface
- `app/static/js/app.js` — browser logic and API/database calls
- `app/static/css/styles.css` — Clearpath CRM styling
- `app/static/images/` — Clearpath logo assets
- `data/clearpathcrm.sqlite` — automatically generated local database
- `docs/` — project documentation

## Administrator database controls

The administrator overview provides database-wide visibility and account administration. Each database section includes a per-record **Remove** action and a **Clear all** action. Both require a confirmation prompt and a second verification prompt before the server permanently deletes records. Account removal is also available from the registered accounts table; the signed-in administrator and the last remaining administrator account are protected from deletion.

Legacy activity-log IDs are normalized to sequential IDs at startup, and new activity records receive the next available database ID so the ID shown in the log matches the SQLite record key.

## Client property posting and marketplace visibility fix
- Client House listings are now written through a dedicated authenticated `POST /api/properties` endpoint.
- The server assigns the SQLite primary key, preventing collisions with listings hidden by role-based filters.
- New listings are saved as `House` and `Available`, with the posting client's username stored as the owner.
- Agents and clients receive available listings from the shared database during `/api/bootstrap`.
- Client property saves no longer generate agent-only activity records that previously caused the full state save to be rejected.
- The client UI waits for the server response and only displays success after the database confirms the listing was saved.

## Latest workspace fixes
- SQLite assigns unique IDs to agent/client records during saves, preventing collisions between records created from filtered views.
- Agents can create and manage their own contacts, deals, tasks, and calendar events without overwriting shared property listings.
- Shared image deletion is limited to the original uploader or an administrator.
- Usernames are normalized to lowercase during registration and login is case-insensitive.
- Messenger keeps the selected recipient during refresh, sorts newest messages first, and uses a vertically scrollable message list.
- Property cards include expandable seller/listing-owner contact information.
- The redundant global Add button was removed; each workspace section keeps its single relevant add action.