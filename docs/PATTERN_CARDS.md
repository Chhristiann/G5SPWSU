# Design Pattern Cards — Clearpath CRM

## Memento — Deal edit history
The frontend keeps in-memory snapshots for deal undo/redo. The current deal records are saved to SQLite. The undo/redo stack resets when the page is reloaded.

## Observer — Workspace activity and message alerts
The frontend records activity and polls the local API for new messages and shared changes. Message records and read status are persisted in SQLite.

## State — Deal lifecycle
Deals move among Prospect, Viewing, Offer, Under Contract, Closed Won and Closed Lost. Deal records are stored in the SQLite `deals` table.
