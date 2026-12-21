# Clearpath CRM v1.1 — Release Notes

**Release date:** 2026-12-21

## Added
- JSON export for administrator CRM data using the Strategy pattern.
- Escalated deal stage with administrator in-app notification and server-side authorization for resolution.
- Multiple property photo selection with Memento-based undo and redo.
- Automated tests for the Phase 3 change-request behaviors.

## Quality and maintenance
- Consolidated architecture and pattern documentation and removed unresolved merge-conflict markers.
- Added a CI coverage threshold of 80% and an ESLint step to the workflow.

## Known limitations
- CR-1 is implemented against the deal lifecycle, not a separate incident-report workflow.
- CR-3 is implemented against property photo lists, not incident-report attachments.
- Undo/redo history is in-memory and resets when the edit form closes or the page reloads.
- The available local coverage report does not instrument every server and browser-application line.
