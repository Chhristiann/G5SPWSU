(() => {
"use strict";

/** Immutable snapshot of a message collection. */
class MessageMemento {
    #state;
    constructor(messages) {
        this.#state = structuredClone(messages);
        Object.freeze(this);
    }
    restore() {
        return structuredClone(this.#state);
    }
}

/** Originator: owns message state and is the only class that creates/restores snapshots. */
class MessageOriginator {
    #messages;
    constructor(messages = []) { this.#messages = structuredClone(messages); }
    get state() { return structuredClone(this.#messages); }
    set state(messages) { this.#messages = structuredClone(messages); }
    save() { return new MessageMemento(this.#messages); }
    restore(memento) {
        if (!(memento instanceof MessageMemento)) throw new TypeError("Invalid message memento.");
        this.#messages = memento.restore();
    }
}

/** Caretaker: stores opaque mementos and never inspects their contents. */
class MessageHistoryCaretaker {
    #originator;
    #undo = [];
    #redo = [];
    #limit;
    constructor(originator, limit = 20) {
        this.#originator = originator;
        this.#limit = Math.max(1, Number(limit) || 20);
    }
    checkpoint() {
        this.#undo.push(this.#originator.save());
        this.#undo = this.#undo.slice(-this.#limit);
        this.#redo = [];
    }
    undo() {
        if (!this.#undo.length) return false;
        this.#redo.push(this.#originator.save());
        this.#originator.restore(this.#undo.pop());
        return true;
    }
    redo() {
        if (!this.#redo.length) return false;
        this.#undo.push(this.#originator.save());
        this.#originator.restore(this.#redo.pop());
        return true;
    }
    get canUndo() { return this.#undo.length > 0; }
    get canRedo() { return this.#redo.length > 0; }
}

/** Export strategy contract. Concrete strategies decide how CRM data is serialized. */
class ExportStrategy {
    export(_data) {
        throw new Error("An export strategy must implement export(data).");
    }
}

/** JSON export strategy for administrator data exports. */
class JsonExportStrategy extends ExportStrategy {
    export(data) {
        if (data === null || typeof data !== "object" || Array.isArray(data)) {
            throw new TypeError("JSON export data must be an object.");
        }
        return JSON.stringify(data, null, 2);
    }
}

/** Context that delegates serialization to the selected export strategy. */
class ExportContext {
    constructor(strategy) { this.setStrategy(strategy); }
    setStrategy(strategy) {
        if (!strategy || typeof strategy.export !== "function") {
            throw new TypeError("A valid export strategy is required.");
        }
        this.strategy = strategy;
    }
    export(data) { return this.strategy.export(data); }
}


/** Immutable photo-list snapshot for a property record (CR-3). */
class PhotoListMemento {
    #photoIds;
    constructor(photoIds) { this.#photoIds = structuredClone(photoIds || []); Object.freeze(this); }
    restore() { return structuredClone(this.#photoIds); }
}
class PhotoListOriginator {
    #photoIds;
    constructor(photoIds = []) { this.#photoIds = structuredClone(photoIds); }
    get state() { return structuredClone(this.#photoIds); }
    set state(photoIds) { this.#photoIds = structuredClone(photoIds || []); }
    save() { return new PhotoListMemento(this.#photoIds); }
    restore(memento) {
        if (!(memento instanceof PhotoListMemento)) throw new TypeError("Invalid photo-list memento.");
        this.#photoIds = memento.restore();
    }
}
class PhotoListHistoryCaretaker {
    #originator; #undo = []; #redo = []; #limit;
    constructor(originator, limit = 20) { this.#originator = originator; this.#limit = Math.max(1, Number(limit) || 20); }
    checkpoint() { this.#undo.push(this.#originator.save()); this.#undo = this.#undo.slice(-this.#limit); this.#redo = []; }
    undo() { if (!this.#undo.length) return false; this.#redo.push(this.#originator.save()); this.#originator.restore(this.#undo.pop()); return true; }
    redo() { if (!this.#redo.length) return false; this.#undo.push(this.#originator.save()); this.#originator.restore(this.#redo.pop()); return true; }
    get canUndo() { return this.#undo.length > 0; }
    get canRedo() { return this.#redo.length > 0; }
}

/** Observer subject for message events. */
class MessageSubject {
    #observers = new Set();
    subscribe(observer) { this.#observers.add(observer); return () => this.#observers.delete(observer); }
    notify(event) { for (const observer of this.#observers) observer.update(event); }
}
class MessageAlertObserver {
    constructor(onMessage) { this.onMessage = onMessage; }
    update(event) { this.onMessage(event); }
}

/** State objects constrain deal-stage transitions. */
class DealStage {
    constructor(name, allowed) { this.name = name; this.allowed = new Set(allowed); }
    canTransitionTo(next, role) {
        if (this.name === "Escalated" && next === "Closed Won" && role !== "admin") return false;
        return this.allowed.has(next);
    }
}
class ProspectStage extends DealStage { constructor() { super("Prospect", ["Viewing", "Offer", "Escalated", "Closed Lost"]); } }
class ViewingStage extends DealStage { constructor() { super("Viewing", ["Prospect", "Offer", "Escalated", "Closed Lost"]); } }
class OfferStage extends DealStage { constructor() { super("Offer", ["Viewing", "Under Contract", "Escalated", "Closed Lost"]); } }
class UnderContractStage extends DealStage { constructor() { super("Under Contract", ["Offer", "Closed Won", "Escalated", "Closed Lost"]); } }
class EscalatedStage extends DealStage { constructor() { super("Escalated", ["Under Contract", "Closed Won", "Closed Lost"]); } }
class ClosedWonStage extends DealStage { constructor() { super("Closed Won", []); } }
class ClosedLostStage extends DealStage { constructor() { super("Closed Lost", []); } }
const dealStages = {
    "Prospect": new ProspectStage(), "Viewing": new ViewingStage(), "Offer": new OfferStage(),
    "Under Contract": new UnderContractStage(), "Escalated": new EscalatedStage(),
    "Closed Won": new ClosedWonStage(), "Closed Lost": new ClosedLostStage()
};
function canTransitionDeal(from, to, role) {
    if (from === to) return true;
    return Boolean(dealStages[from] && dealStages[from].canTransitionTo(to, role));
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = { PhotoListMemento, PhotoListOriginator, PhotoListHistoryCaretaker, MessageMemento, MessageOriginator, MessageHistoryCaretaker,
        MessageSubject, MessageAlertObserver, ExportStrategy, JsonExportStrategy, ExportContext,
        canTransitionDeal, dealStages };
} else {
    window.ClearpathPatterns = { PhotoListMemento, PhotoListOriginator, PhotoListHistoryCaretaker, MessageMemento, MessageOriginator, MessageHistoryCaretaker,
        MessageSubject, MessageAlertObserver, ExportStrategy, JsonExportStrategy, ExportContext,
        canTransitionDeal, dealStages };
}
})();
