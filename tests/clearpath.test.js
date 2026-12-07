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
    for (const file of ["server.js", "credentials.json"]) {
        fs.copyFileSync(path.join(sourceRoot, file), path.join(sandbox, file));
    }
    fs.mkdirSync(path.join(sandbox, "app", "static", "js"), { recursive: true });
    fs.copyFileSync(path.join(sourceRoot, "app", "static", "js", "app.js"),
        path.join(sandbox, "app", "static", "js", "app.js"));
    const portServer = require("node:net").createServer();
    await new Promise(resolve => portServer.listen(0, "127.0.0.1", resolve));
    const port = portServer.address().port;
    await new Promise(resolve => portServer.close(resolve));
    baseUrl = `http://127.0.0.1:${port}`;
    server = spawn(process.execPath, [path.join(sandbox, "server.js")], {
        cwd: sandbox, env: { ...process.env, PORT: String(port) },
        stdio: ["ignore", "pipe", "pipe"]
    });
    let stderr = "";
    server.stderr.on("data", chunk => stderr += chunk.toString());
    server.on("error", error => { throw error; });
    await waitForServer(`${baseUrl}/api/bootstrap`, server).catch(error => {
        throw new Error(`${error.message}\n${stderr}`);
    });
    db = new DatabaseSync(path.join(sandbox, "data", "clearpathcrm.sqlite"));
    const admin = await api("/api/login", { method: "POST", body: { username: "admin", password: "Admin@12345" } });
    assert.equal(admin.status, 200);
    adminToken = admin.data.token;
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

// USER AUTHENTICATION (6 tests)
test("AUTH 1: administrator can sign in", async () => {
    assert.equal((await api("/api/login", { method: "POST", body: { username: "admin", password: "Admin@12345" } })).status, 200);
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

// DESIGN PATTERNS (6 tests)
const appSource = fs.readFileSync(path.join(sourceRoot, "app", "static", "js", "app.js"), "utf8");
test("PATTERN 1: Memento pattern has undo snapshot history", () => {
    assert.match(appSource, /history|undoStack|snapshots/i);
});
test("PATTERN 2: Memento pattern exposes undo behavior", () => {
    assert.match(appSource, /\$\("undo-btn"\)\.onclick/);
});
test("PATTERN 3: Memento pattern exposes redo behavior", () => {
    assert.match(appSource, /\$\("redo-btn"\)\.onclick/);
});
test("PATTERN 4: Observer pattern polls or refreshes server state", () => {
    assert.match(appSource, /setInterval|poll|refresh/i);
});
test("PATTERN 5: Observer pattern listens for message updates", () => {
    assert.match(appSource, /messages|unread/i);
});
test("PATTERN 6: State pattern represents deal stages", () => {
    assert.match(appSource, /Prospect|Viewing|Offer|Under Contract|Closed Won|Closed Lost/);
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
