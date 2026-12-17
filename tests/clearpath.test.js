const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawn } = require("node:child_process");
const { DatabaseSync } = require("node:sqlite");

const sourceRoot = path.resolve(__dirname, "..");
let sandbox, server, baseUrl, adminToken, clientToken, agentToken;
let db;

async function waitForServer(url, child) {
    const deadline = Date.now() + 10000;
    while (Date.now() < deadline) {
        if (child.exitCode !== null) throw new Error(`Server exited early (${child.exitCode}).`);
        try {
            const response = await fetch(url);
            if (response.status < 500) return;
        } catch {}
        await new Promise(resolve => setTimeout(resolve, 100));
    }
    throw new Error("Server did not become ready within 10 seconds.");
}
async function api(route, { method = "GET", token, body } = {}) {
    const headers = {};
    if (body !== undefined) headers["content-type"] = "application/json";
    if (token) headers["x-clearpath-session"] = token;
    const response = await fetch(`${baseUrl}${route}`, {
        method, headers, body: body === undefined ? undefined : JSON.stringify(body)
    });
    const raw = await response.text();
    let data;
    try { data = raw ? JSON.parse(raw) : {}; } catch { data = raw; }
    return { status: response.status, data };
}
function payloadRow(table, id) {
    return db.prepare(`SELECT id, payload FROM ${table} WHERE id = ?`).get(id);
}

before(async () => {
    sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "clearpath-tests-"));
    fs.mkdirSync(path.join(sandbox, "data"), { recursive: true });
    for (const file of ["server.js"]) {
        fs.copyFileSync(path.join(sourceRoot, file), path.join(sandbox, file));
    }
    fs.mkdirSync(path.join(sandbox, "app", "static", "js"), { recursive: true });
    for (const file of ["app.js", "design-patterns.js"]) {
        fs.copyFileSync(path.join(sourceRoot, "app", "static", "js", file),
            path.join(sandbox, "app", "static", "js", file));
    }
    const portServer = require("node:net").createServer();
    await new Promise(resolve => portServer.listen(0, "127.0.0.1", resolve));
    const port = portServer.address().port;
    await new Promise(resolve => portServer.close(resolve));
    baseUrl = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, [path.join(sandbox, "server.js")], {
        cwd: sandbox, env: { ...process.env, PORT: String(port), CLEARPATH_ADMIN_USERNAME: "admin", CLEARPATH_ADMIN_PASSWORD: "Admin@123456" },
        stdio: ["ignore", "pipe", "pipe"]
    });
    let stderr = "";
    server.stderr.on("data", chunk => stderr += chunk.toString());
    server.on("error", error => { throw error; });
    await waitForServer(`${baseUrl}/api/bootstrap`, server).catch(error => {
        throw new Error(`${error.message}\n${stderr}`);
    });
    db = new DatabaseSync(path.join(sandbox, "data", "clearpathcrm.sqlite"));
    assert.equal((await api("/api/setup-status")).data.needsAdministrator, true);
    const setup = await api("/api/setup-admin", { method: "POST", body: {
        username: "admin", password: "Admin@123456", full_name: "Test Administrator",
        email: "admin@example.test"
    }});
    assert.equal(setup.status, 201);
    adminToken = setup.data.token;
    const client = await api("/api/register", { method: "POST", body: {
        username: "testclient", password: "ClientPass123", full_name: "Test Client",
        email: "client@example.test", role: "client"
    }});
    assert.equal(client.status, 201);
    clientToken = client.data.token;
    const agent = await api("/api/register", { method: "POST", body: {
        username: "testagent", password: "AgentPass123", full_name: "Test Agent",
        email: "agent@example.test", role: "agent"
    }});
    assert.equal(agent.status, 201);
    agentToken = agent.data.token;
});

after(() => {
    try { db?.close(); } catch {}
    if (server && server.exitCode === null) server.kill();
    if (sandbox) fs.rmSync(sandbox, { recursive: true, force: true });
});

// FIRST ADMINISTRATOR SETUP
test("SETUP 1: fresh database allows first administrator creation", async () => {
    assert.equal((await api("/api/setup-status")).data.needsAdministrator, false);
});
test("SETUP 2: second administrator creation is blocked", async () => {
    const result = await api("/api/setup-admin", { method: "POST", body: {
        username: "secondadmin", password: "AnotherAdminPass123", full_name: "Second Admin"
    }});
    assert.equal(result.status, 409);
});
test("SETUP 3: ordinary registration cannot create an administrator", async () => {
    const result = await api("/api/register", { method: "POST", body: {
        username: "badadmin", password: "SomePassword123", full_name: "Bad Admin", role: "admin"
    }});
    assert.equal(result.status, 400);
});

// USER AUTHENTICATION (6 tests)
test("AUTH 1: administrator can sign in", async () => {
    assert.equal((await api("/api/login", { method: "POST", body: { username: "admin", password: "Admin@123456" } })).status, 200);
});
test("AUTH 2: client can sign in", async () => {
    assert.equal((await api("/api/login", { method: "POST", body: { username: "testclient", password: "ClientPass123" } })).status, 200);
});
test("AUTH 3: agent can sign in", async () => {
    assert.equal((await api("/api/login", { method: "POST", body: { username: "testagent", password: "AgentPass123" } })).status, 200);
});
test("AUTH 4: usernames are case-insensitive", async () => {
    assert.equal((await api("/api/login", { method: "POST", body: { username: "TESTCLIENT", password: "ClientPass123" } })).status, 200);
});
test("AUTH 5: protected bootstrap rejects anonymous requests", async () => {
    assert.equal((await api("/api/bootstrap")).status, 401);
});
test("AUTH 6: logout invalidates the session", async () => {
    const login = await api("/api/login", { method: "POST", body: { username: "testagent", password: "AgentPass123" } });
    assert.equal(login.status, 200);
    assert.equal((await api("/api/logout", { method: "POST", token: login.data.token })).status, 200);
    assert.equal((await api("/api/bootstrap", { token: login.data.token })).status, 401);
});

// MAIN APPLICATION FEATURES (10 tests)
let clientPropertyId;
test("FEATURE 1: client can create a House listing", async () => {
    const r = await api("/api/properties", { method: "POST", token: clientToken, body: {
        address: "100 Test Street", city: "Detroit", price: 225000, beds: 3, baths: 2
    }});
    assert.equal(r.status, 201);
    assert.equal(r.data.property.property_type, "House");
    clientPropertyId = r.data.property.id;
});
test("FEATURE 2: new client listing starts Available", async () => {
    assert.equal(payloadRow("properties", clientPropertyId).id, clientPropertyId);
    assert.equal(JSON.parse(payloadRow("properties", clientPropertyId).payload).status, "Available");
});
test("FEATURE 3: client can update own listing status to Sold in place", async () => {
    const r = await api(`/api/properties/${clientPropertyId}`, { method: "PUT", token: clientToken, body: { status: "Sold" } });
    assert.equal(r.status, 200);
    assert.equal(r.data.property.id, clientPropertyId);
    assert.equal(r.data.property.status, "Sold");
});
test("FEATURE 4: changing status does not create a duplicate row", async () => {
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM properties WHERE address = ?").get("100 Test Street").n, 1);
});
test("FEATURE 5: changed status is persisted in SQLite columns and payload", async () => {
    const row = payloadRow("properties", clientPropertyId);
    assert.equal(row.id, clientPropertyId);
    assert.equal(JSON.parse(row.payload).status, "Sold");
    assert.equal(db.prepare("SELECT status FROM properties WHERE id = ?").get(clientPropertyId).status, "Sold");
});
test("FEATURE 6: agent can see the client's property", async () => {
    const r = await api("/api/bootstrap", { token: agentToken });
    assert.equal(r.status, 200);
    assert.ok(r.data.state.properties.some(p => p.id === clientPropertyId));
});
test("FEATURE 7: client can see all property statuses", async () => {
    const r = await api("/api/bootstrap", { token: clientToken });
    assert.ok(r.data.state.properties.some(p => p.id === clientPropertyId && p.status === "Sold"));
});
test("FEATURE 8: non-owner cannot edit another user's listing", async () => {
    const r = await api(`/api/properties/${clientPropertyId}`, { method: "PUT", token: agentToken, body: { status: "Available" } });
    assert.equal(r.status, 403);
});
test("FEATURE 9: client cannot create non-House property", async () => {
    const r = await api("/api/state", { method: "PUT", token: clientToken, body: { properties: [{ id: 987654, address: "Bad", city: "Detroit", property_type: "Condo", status: "Available" }] } });
    assert.equal(r.status, 403);
});
test("FEATURE 10: profile image bytes are available to client and agent sessions", async () => {
    const dataUrl = "data:image/png;base64,iVBORw0KGgo=";
    db.prepare("INSERT INTO images (name, uploaded_by, data_url, created_at, uploaded_by_username) VALUES (?, ?, ?, ?, ?)")
        .run("sample.png", "Test Client", dataUrl, new Date().toISOString(), "testclient");
    for (const token of [clientToken, agentToken]) {
        const r = await api("/api/bootstrap", { token });
        assert.ok(r.data.images.some(image => image.name === "sample.png" && image.dataUrl === dataUrl));
    }
});

// DATABASE OPERATIONS (6 tests)
test("DB 1: client property insert creates one SQLite row", () => {
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM properties WHERE id = ?").get(clientPropertyId).n, 1);
});
test("DB 2: property update changes the existing primary key row", () => {
    assert.equal(db.prepare("SELECT id FROM properties WHERE id = ?").get(clientPropertyId).id, clientPropertyId);
});
test("DB 3: update does not increase property table row count", () => {
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM properties").get().n, 1);
});
test("DB 4: image uploads persist in the images table", () => {
    assert.equal(db.prepare("SELECT COUNT(*) AS n FROM images WHERE name = ?").get("sample.png").n, 1);
});
test("DB 5: password hashes are stored instead of plaintext passwords", () => {
    const row = db.prepare("SELECT password_hash FROM users WHERE username = ?").get("testclient");
    assert.notEqual(row.password_hash, "ClientPass123");
    assert.equal(row.password_hash.length, 128);
});
test("DB 6: application initialization marker is persisted", () => {
    assert.equal(db.prepare("SELECT value FROM app_meta WHERE key = 'initialized'").get().value, "true");
});

// DESIGN PATTERNS: behavioral tests
const {
    MessageOriginator, MessageHistoryCaretaker, MessageSubject,
    MessageAlertObserver, ExportStrategy, JsonExportStrategy, ExportContext, canTransitionDeal
} = require("../app/static/js/design-patterns.js");

test("CR-3: property photo list is persisted in the existing SQLite record", async () => {
    const id = 99131;
    const property = { id, address: "Photo List Test", city: "Detroit", price: 100, beds: 1, baths: 1, property_type: "House", status: "Available", image_id: null, photo_ids: [21, 22], owner_username: "testagent" };
    db.prepare("INSERT OR REPLACE INTO properties (id,address,city,price,beds,baths,property_type,status,image_id,payload) VALUES (?,?,?,?,?,?,?,?,?,?)")
      .run(id, property.address, property.city, property.price, property.beds, property.baths, property.property_type, property.status, null, JSON.stringify(property));
    const updated = await api(`/api/properties/${id}`, { method: "PUT", token: agentToken, body: { ...property, photo_ids: [21, 22, 23] } });
    assert.equal(updated.status, 200);
    assert.deepEqual(updated.data.property.photo_ids, [21, 22, 23]);
    assert.deepEqual(JSON.parse(payloadRow("properties", id).payload).photo_ids, [21, 22, 23]);
});

test("CR-3 Memento: undo restores the exact property photo list and redo reapplies it", () => {
    const { PhotoListOriginator, PhotoListHistoryCaretaker } = require("../app/static/js/design-patterns.js");
    const originator = new PhotoListOriginator([11, 12]);
    const caretaker = new PhotoListHistoryCaretaker(originator);
    caretaker.checkpoint(); originator.state = [11, 12, 13];
    assert.equal(caretaker.undo(), true);
    assert.deepEqual(originator.state, [11, 12]);
    assert.equal(caretaker.redo(), true);
    assert.deepEqual(originator.state, [11, 12, 13]);
});

test("PATTERN MEMENTO: undo restores the exact message state", () => {
    const originator = new MessageOriginator([{ id: 1, body: "first", attachments: ["a.jpg"] }]);
    const caretaker = new MessageHistoryCaretaker(originator);
    caretaker.checkpoint();
    originator.state = [...originator.state, { id: 2, body: "second", attachments: ["b.jpg"] }];
    assert.equal(caretaker.undo(), true);
    assert.deepEqual(originator.state, [{ id: 1, body: "first", attachments: ["a.jpg"] }]);
});
test("PATTERN MEMENTO: redo restores the exact later state", () => {
    const originator = new MessageOriginator([{ id: 1, body: "first" }]);
    const caretaker = new MessageHistoryCaretaker(originator);
    caretaker.checkpoint(); originator.state = [...originator.state, { id: 2, body: "second" }];
    assert.equal(caretaker.undo(), true);
    assert.equal(caretaker.redo(), true);
    assert.deepEqual(originator.state, [{ id: 1, body: "first" }, { id: 2, body: "second" }]);
});
test("PATTERN MEMENTO: a new checkpoint clears redo history", () => {
    const originator = new MessageOriginator([{ id: 1 }]);
    const caretaker = new MessageHistoryCaretaker(originator);
    caretaker.checkpoint(); originator.state = [{ id: 1 }, { id: 2 }];
    caretaker.undo(); caretaker.checkpoint();
    assert.equal(caretaker.canRedo, false);
});
test("PATTERN OBSERVER: subscribers receive events and can unsubscribe", () => {
    const subject = new MessageSubject(); let received = 0;
    const unsubscribe = subject.subscribe(new MessageAlertObserver(event => { received += event.count; }));
    subject.notify({ type: "received", count: 2 });
    unsubscribe(); subject.notify({ type: "received", count: 5 });
    assert.equal(received, 2);
});
test("CR-2: JSON export strategy serializes all CRM collections and safe user fields", () => {
    const exportData = {
        application: "Clearpath CRM",
        exportVersion: 1,
        format: "json",
        exportedAt: "2026-12-17T12:00:00.000Z",
        records: {
            contacts: [{ id: 1, name: "Jordan Lee" }],
            properties: [{ id: 2, address: "10 Main St" }],
            deals: [{ id: 3, title: "Sample deal" }],
            tasks: [], events: [], activity: [], messages: [], documents: []
        },
        users: [{ username: "agent1", role: "agent", full_name: "Agent One", email: "agent@example.test" }]
    };
    const exporter = new ExportContext(new JsonExportStrategy());
    const json = exporter.export(exportData);
    const parsed = JSON.parse(json);
    assert.deepEqual(parsed, exportData);
    assert.equal(parsed.records.contacts[0].name, "Jordan Lee");
    assert.equal(parsed.records.deals[0].title, "Sample deal");
    assert.equal(Object.hasOwn(parsed.users[0], "password_hash"), false);
});
test("CR-2: export context can switch strategies and rejects invalid strategies", () => {
    const exporter = new ExportContext(new JsonExportStrategy());
    assert.throws(() => exporter.setStrategy({}), /valid export strategy/);
    assert.throws(() => new JsonExportStrategy().export([]), /must be an object/);
    assert.throws(() => new ExportStrategy().export({}), /must implement export/);
});
test("PATTERN STATE: allowed and disallowed deal transitions are enforced", () => {
    assert.equal(canTransitionDeal("Prospect", "Viewing", "agent"), true);
    assert.equal(canTransitionDeal("Prospect", "Closed Won", "agent"), false);
});
test("PATTERN STATE: only admins can close an escalated deal", () => {
    assert.equal(canTransitionDeal("Escalated", "Closed Won", "agent"), false);
    assert.equal(canTransitionDeal("Escalated", "Closed Won", "admin"), true);
});
test("SECURITY: API blocks non-admin from resolving an escalated deal", async () => {
    const id = 99001;
    const deal = { id, title: "Escalation test", stage: "Escalated", owner_username: "testagent" };
    db.prepare("INSERT OR REPLACE INTO deals (id,title,client,property_address,value,stage,updated_at,payload) VALUES (?,?,?,?,?,?,?,?)")
      .run(id, deal.title, "", "", 0, deal.stage, "", JSON.stringify(deal));
    const boot = await api("/api/bootstrap", { token: agentToken });
    boot.data.state.deals = boot.data.state.deals.filter(item => Number(item.id) !== id);
    boot.data.state.deals.push({ ...deal, stage: "Closed Won" });
    const denied = await api("/api/state", { method: "PUT", token: agentToken, body: boot.data.state });
    assert.equal(denied.status, 403);
    const adminBoot = await api("/api/bootstrap", { token: adminToken });
    adminBoot.data.state.deals = adminBoot.data.state.deals.filter(item => Number(item.id) !== id);
    adminBoot.data.state.deals.push({ ...deal, stage: "Closed Won" });
    const allowed = await api("/api/state", { method: "PUT", token: adminToken, body: adminBoot.data.state });
    assert.equal(allowed.status, 200);
});
// PHASE 3 CR-1 ADMIN ESCALATION AND MESSAGING
test("CR-1: administrator bootstrap includes messages across all accounts", async () => {
    const record = { id: 99101, sender: "testagent", recipient: "admin", subject: "Deal escalated", body: "Please review.", sent_at: new Date().toISOString(), read: false };
    db.prepare("INSERT OR REPLACE INTO messages (id,sender,recipient,subject,body,sent_at,read,payload) VALUES (?,?,?,?,?,?,?,?)")
      .run(record.id, record.sender, record.recipient, record.subject, record.body, record.sent_at, 0, JSON.stringify(record));
    const adminBoot = await api("/api/bootstrap", { token: adminToken });
    assert.equal(adminBoot.status, 200);
    assert.ok(adminBoot.data.state.messages.some(message => message.id === record.id));
    const clientBoot = await api("/api/bootstrap", { token: clientToken });
    assert.equal(clientBoot.data.state.messages.some(message => message.id === record.id), false);
});

test("CR-1: administrator can retrieve the deal board records", async () => {
    const id = 99102;
    const deal = { id, title: "Admin escalation review", client: "Test", property_address: "1 Test St", value: 100, stage: "Escalated", updated_at: "", owner_username: "testagent" };
    db.prepare("INSERT OR REPLACE INTO deals (id,title,client,property_address,value,stage,updated_at,payload) VALUES (?,?,?,?,?,?,?,?)")
      .run(id, deal.title, deal.client, deal.property_address, deal.value, deal.stage, deal.updated_at, JSON.stringify(deal));
    const boot = await api("/api/bootstrap", { token: adminToken });
    assert.ok(boot.data.state.deals.some(item => Number(item.id) === id && item.stage === "Escalated"));
});

test("CR-1: server rejects an invalid transition from Escalated for an agent", async () => {
    const id = 99103;
    const deal = { id, title: "Escalation guard", client: "Test", property_address: "2 Test St", value: 100, stage: "Escalated", updated_at: "", owner_username: "testagent" };
    db.prepare("INSERT OR REPLACE INTO deals (id,title,client,property_address,value,stage,updated_at,payload) VALUES (?,?,?,?,?,?,?,?)")
      .run(id, deal.title, deal.client, deal.property_address, deal.value, deal.stage, deal.updated_at, JSON.stringify(deal));
    const boot = await api("/api/bootstrap", { token: agentToken });
    const changed = { ...boot.data.state, deals: boot.data.state.deals.map(item => Number(item.id) === id ? { ...item, stage: "Closed Won" } : item) };
    const denied = await api("/api/state", { method: "PUT", token: agentToken, body: changed });
    assert.equal(denied.status, 403);
    assert.match(denied.data.error, /administrator/i);
});

test("CR-1: administrator can resolve an escalated deal", async () => {
    const id = 99104;
    const deal = { id, title: "Admin resolution", client: "Test", property_address: "3 Test St", value: 100, stage: "Escalated", updated_at: "", owner_username: "testagent" };
    db.prepare("INSERT OR REPLACE INTO deals (id,title,client,property_address,value,stage,updated_at,payload) VALUES (?,?,?,?,?,?,?,?)")
      .run(id, deal.title, deal.client, deal.property_address, deal.value, deal.stage, deal.updated_at, JSON.stringify(deal));
    const boot = await api("/api/bootstrap", { token: adminToken });
    const changed = { ...boot.data.state, deals: boot.data.state.deals.map(item => Number(item.id) === id ? { ...item, stage: "Closed Won" } : item) };
    const allowed = await api("/api/state", { method: "PUT", token: adminToken, body: changed });
    assert.equal(allowed.status, 200);
    assert.equal(JSON.parse(payloadRow("deals", id).payload).stage, "Closed Won");
});

// INPUT VALIDATION / ERROR HANDLING (6 tests)
test("VALIDATION 1: registration rejects short passwords", async () => {
    const r = await api("/api/register", { method: "POST", body: { username: "shortpw", password: "123", full_name: "Short Password", role: "client" } });
    assert.equal(r.status, 400);
});
test("VALIDATION 2: registration rejects malformed usernames", async () => {
    const r = await api("/api/register", { method: "POST", body: { username: "bad name!", password: "Password123", full_name: "Bad Name", role: "client" } });
    assert.equal(r.status, 400);
});
test("VALIDATION 3: registration rejects unsupported admin self-registration", async () => {
    const r = await api("/api/register", { method: "POST", body: { username: "newadmin", password: "Password123", full_name: "New Admin", role: "admin" } });
    assert.equal(r.status, 400);
});
test("VALIDATION 4: registration rejects duplicate usernames ignoring case", async () => {
    const r = await api("/api/register", { method: "POST", body: { username: "TESTCLIENT", password: "Password123", full_name: "Duplicate", role: "client" } });
    assert.equal(r.status, 400);
});
test("VALIDATION 5: property creation rejects missing address/city", async () => {
    const r = await api("/api/properties", { method: "POST", token: clientToken, body: { address: "", city: "" } });
    assert.equal(r.status, 400);
});
test("VALIDATION 6: wrong password is rejected", async () => {
    const r = await api("/api/login", { method: "POST", body: { username: "testclient", password: "wrong-password" } });
    assert.equal(r.status, 401);
});
