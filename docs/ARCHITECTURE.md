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
