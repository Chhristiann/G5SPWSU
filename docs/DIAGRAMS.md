# Phase 3 design diagrams

These diagrams show the main pattern interactions in the current project. They describe the existing code structure; they are not a substitute for testing each workflow in the browser.

## Memento — message undo and redo

```mermaid
sequenceDiagram
    actor User
    participant UI as Messenger
    participant Caretaker as MessageHistoryCaretaker
    participant Originator as MessageOriginator
    participant DB as SQLite API
    User->>UI: Edit outgoing message and photo list
    UI->>Caretaker: checkpoint()
    Caretaker->>Originator: save()
    Originator-->>Caretaker: MessageMemento
    UI->>Originator: update message state
    UI->>DB: save message changes
    DB-->>UI: saved
    User->>UI: Undo
    UI->>Caretaker: undo()
    Caretaker->>Originator: restore(memento)
    Originator-->>UI: previous message state
    UI->>DB: save restored state
    DB-->>UI: saved
    User->>UI: Redo
    UI->>Caretaker: redo()
    Caretaker->>Originator: restore(memento)
    UI->>DB: save later state
```

## Observer — in-app message alert

```mermaid
sequenceDiagram
    participant Refresh as Data refresh
    participant Subject as MessageSubject
    participant Observer as MessageAlertObserver
    participant UI as Alert area
    Refresh->>Subject: notify(message event)
    Subject->>Observer: update(event)
    Observer->>UI: show unread alert
```

## State — deal escalation

```mermaid
sequenceDiagram
    actor Agent
    participant UI as Deal controls
    participant State as Current DealStage
    participant Server as server.js
    participant Admin as Admin account
    Agent->>UI: Choose Escalated
    UI->>State: canTransitionTo(Escalated)
    State-->>UI: allowed
    UI->>Server: Save deal and notification
    Server->>Server: Validate stage change
    Server-->>Admin: Notification appears in CRM
    Agent->>Server: Try to close escalated deal
    Server-->>Agent: 403 Forbidden
    Note over Admin: Admin sees messages addressed to their account.
    Note over Admin: Other conversations remain in the overview Message Log.
```

## Application layout

The browser interface is built with HTML, CSS and JavaScript. The Node.js server handles API requests and SQLite reads/writes. The pattern classes are kept in `app/static/js/design-patterns.js`. The server still contains the database and route logic; this project has not been refactored into a separate service layer.
