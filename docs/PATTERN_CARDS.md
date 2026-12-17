<<<<<<< HEAD
# Design pattern notes

## Memento — message history

**Why it is used:** Users may need to undo or redo a change to an outgoing message.

**How it works:** `MessageOriginator` saves and restores the message state. `MessageMemento` holds a cloned snapshot. `MessageHistoryCaretaker` manages the undo and redo stacks without reading the snapshot's contents.

**Roles in this project:**
- `MessageOriginator` — Originator
- `MessageMemento` — Memento
- `MessageHistoryCaretaker` — Caretaker

The history is limited to 20 snapshots and is cleared when the user reloads or signs out. The message records themselves are stored in SQLite. The existing code is present in the project; the latest update did not add photo-attachment undo/redo verification.

## Observer — message alerts

**Why it is used:** The application needs to show an alert when a new message event is received without putting all alert behavior inside the code that creates the message.

**How it works:** `MessageSubject` provides `subscribe` and `notify`. `MessageAlertObserver` receives events and updates the in-app alert. The application refreshes data periodically; the Observer classes distribute events inside the browser application.

**Roles in this project:**
- `MessageSubject` — Subject
- `MessageAlertObserver` — Concrete Observer

This is an in-app notification pattern. It does not send email, SMS or push notifications.

## State — deal stages

**Why it is used:** Deals move through stages, and not every stage change should be allowed.

**How it works:** `DealStage` defines the shared behavior. `ProspectStage`, `ViewingStage`, `OfferStage`, `UnderContractStage`, `EscalatedStage`, `ClosedWonStage` and `ClosedLostStage` contain the rules for their stages. `canTransitionDeal()` checks whether a requested change is allowed. The server checks the transition again before saving it.

**Roles in this project:**
- `DealStage` — shared State behavior
- The individual stage classes — Concrete States

The server-side check prevents an agent or client from bypassing the browser and moving an escalated deal to `Closed Won`.

## Jira references

Add the team's actual Jira issue keys to the relevant stories and replace any placeholders before submitting. Do not leave example keys in the final project.
=======
# Design Pattern Cards — Clearpath CRM

## Memento — Deal edit history
The frontend keeps in-memory snapshots for deal undo/redo. The current deal records are saved to SQLite. The undo/redo stack resets when the page is reloaded.

## Observer — Workspace activity and message alerts
The frontend records activity and polls the local API for new messages and shared changes. Message records and read status are persisted in SQLite.

## State — Deal lifecycle
Deals move among Prospect, Viewing, Offer, Under Contract, Closed Won and Closed Lost. Deal records are stored in the SQLite `deals` table.
>>>>>>> origin/G5SPWSU-Phase3
