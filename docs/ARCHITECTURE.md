<<<<<<< HEAD
# Clearpath CRM architecture

## Main parts

- `login.html` and `dashboard.html` provide the browser interface.
- `app/static/js/app.js` handles browser actions and calls the API.
- `server.js` runs the local HTTP server and handles database operations.
- `data/clearpathcrm.sqlite` stores CRM records.
- `app/static/css/styles.css` contains the page styles.

The browser does not open the SQLite file itself. It sends requests to `server.js`, and the server reads or updates the database.

## Typical request flow

1. A user submits their login details through `login.html`.
2. `server.js` checks the password against the salted hash in the `users` table.
3. The dashboard requests the user's CRM data from `/api/bootstrap`.
4. Changes are sent to the API and saved to SQLite.
5. Profile and account changes use the user routes.
6. Password updates use `/api/change-password`.
7. Image uploads and deletions use the image routes.

## Database tables

The database contains `contacts`, `properties`, `deals`, `tasks`, `events`, `activity`, `messages`, `documents`, `users`, `images` and `app_meta`.

Most CRM records have dedicated columns for common fields and a JSON payload for the rest of the record. User credentials and uploaded images have their own columns.

## Administrator message behavior

The administrator's Messenger inbox is limited to messages addressed to the signed-in administrator. Messages exchanged between clients and agents are not listed in that inbox. They remain in the Message Log on the Admin Overview.

The administrator does not have a Deal Pipeline page in the current interface. Deal records remain stored and can be reviewed in the overview records.

## Local use

The server listens on `127.0.0.1`, so this setup is intended for local testing on one computer. The database file holds CRM data; `localStorage` only keeps the browser's current sign-in marker.
=======
# Clearpath CRM — Local SQLite Architecture

## Application layers

- **Frontend:** `login.html`, `dashboard.html`, `app/static/css/styles.css`
- **Browser logic:** `app/static/js/app.js`
- **Local application server:** `server.js` (Node.js built-in HTTP server)
- **Database:** SQLite through Node.js built-in `node:sqlite`
- **Database file:** `data/clearpathcrm.sqlite`

The browser does not connect directly to the SQLite file. It sends HTTP requests to the local JavaScript server, and the server performs SQL queries and writes.

## Data flow

1. `login.html` posts credentials to `/api/login`.
2. `server.js` validates the password against its salted hash in the `users` table.
3. `dashboard.html` loads CRM data from `/api/bootstrap`.
4. `app.js` saves CRM collection changes through `/api/state`.
5. Profile and user administration actions use `/api/users` routes.
6. Password changes use `/api/change-password`.
7. Image uploads/deletions use `/api/images`.

## SQL tables

The schema includes `contacts`, `properties`, `deals`, `tasks`, `events`, `activity`, `messages`, `documents`, `users`, `images` and `app_meta`.

Each CRM record is stored as an individual SQL row. Common fields (for example contact name/email, property address/price/status, deal stage/value, task due date/status, message sender/recipient/read status, and document filename) have dedicated SQL columns. A JSON payload column also preserves the full frontend record shape. User credentials and image records use dedicated columns.

## Local scope

The server binds to `127.0.0.1` and is intended for single-computer testing. `localStorage` retains only the current signed-in username/session marker; CRM records are stored in SQLite.
>>>>>>> origin/G5SPWSU-Phase3
