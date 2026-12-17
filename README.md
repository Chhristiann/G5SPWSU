# Clearpath CRM

Clearpath CRM is a local property and client management application. It uses HTML, CSS and browser JavaScript for the interface, a Node.js server for the API, and SQLite to save records.

## What you need

- Node.js 22.13 or newer.
- A modern web browser.

The project uses Node's built-in `node:sqlite` module, so you do not need to install or run a separate database server.

## Run the application

1. Extract the project ZIP.
2. Open Command Prompt or PowerShell in the `ClearpathCRM` folder, where `server.js` and `package.json` are located.
3. Start the server:

   ```cmd
   node server.js
   ```

4. Open `http://127.0.0.1:3000` in your browser.
5. Leave the terminal window open while you use the CRM.

Do not open `login.html` or `dashboard.html` directly. Use the local address above so the browser can communicate with the server.

## Create the first administrator

The supplied project database has no administrator account. When you first open the login page, choose **Create Administrator** and complete the form. Use a password with at least 12 characters.

This setup option is available only while the database has no administrator. Once an administrator account is created, the option is hidden. Regular account registration is limited to Client and Agent roles.

## Accounts and permissions

- **Client:** can view available properties, manage their own property listings and contact agents through Messenger.
- **Agent:** can work with their own contacts, deals and calendar items, view available listings, and use Messenger.
- **Admin:** can view the overview and its database records, manage accounts, and review the full Message Log. The admin Messenger inbox shows only messages addressed to the signed-in administrator. Messages between other users stay in the overview log. The administrator does not have a Deal Pipeline page.

The server checks permissions for protected operations. Hiding a page or button in the browser is not the only access check.

## Database

The local database is stored at:

`data/clearpathcrm.sqlite`

The application creates this file when it starts if it does not already exist. The main tables are:

| Table | Contents |
|---|---|
| `contacts` | Contacts and leads |
| `properties` | Property listings |
| `deals` | Deal records and stages |
| `tasks` | Tasks and due dates |
| `events` | Calendar events |
| `activity` | Activity history |
| `messages` | Internal messages and read status |
| `documents` | Document details |
| `users` | User profiles and password hashes |
| `images` | Uploaded image data |
| `app_meta` | Application setup information |

CRM records are stored in SQLite. Passwords are stored as salted scrypt hashes, not as plain text. The browser's `localStorage` is used for the current sign-in marker; it is not the database.

## Run the checks

From the project folder:

```cmd
npm run check
npm test
npm run coverage
```

- `npm run check` checks JavaScript syntax.
- `npm test` runs the automated test suite.
- `npm run coverage` runs the tests and prints the coverage report.

In the current local run, `npm test` completed with 42 passing tests. The coverage report measures the pattern module and test file; it does not measure the complete browser and server application. Do not use its combined percentage as proof of whole-application coverage.

## Reset a test database

Resetting the database deletes the CRM records and accounts stored in it.

1. Stop the server with `Ctrl+C`.
2. Make a backup of `data/clearpathcrm.sqlite` if you need any of its records.
3. Delete `clearpathcrm.sqlite` and any matching `clearpathcrm.sqlite-shm` and `clearpathcrm.sqlite-wal` files from the `data` folder.
4. Start the server again with `node server.js`.
5. Create the first administrator from the login page.

Do not reset the database if you need to keep its existing data.

## Main project files

- `server.js` — local HTTP server, SQLite setup and API routes.
- `login.html` — sign-in and account setup screen.
- `dashboard.html` — CRM interface.
- `app/static/js/app.js` — browser-side application logic.
- `app/static/js/design-patterns.js` — Memento, Observer and State pattern classes.
- `app/static/css/styles.css` — application styling.
- `tests/clearpath.test.js` — automated tests.
- `docs/` — project notes and supporting documentation.

## Current scope and known limits

The latest changes cover the CR-1 deal escalation rules, administrator messaging behavior, first-admin setup and the administrator navigation change. The JSON export and Memento code were present in the supplied baseline; they were not newly implemented or fully re-verified as part of this update.

This is a local classroom project, not a production deployment. It does not provide external email or SMS delivery, and it binds to `127.0.0.1`.
