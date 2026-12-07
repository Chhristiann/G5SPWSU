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
