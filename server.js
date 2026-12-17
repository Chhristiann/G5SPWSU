const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");
<<<<<<< HEAD
const { canTransitionDeal } = require("./app/static/js/design-patterns.js");
=======
>>>>>>> origin/G5SPWSU-Phase3

const ROOT = __dirname;
const PORT = Number(process.env.PORT || 3000);
const DB_PATH = path.join(ROOT, "data", "clearpathcrm.sqlite");
const COLLECTIONS = ["contacts", "properties", "deals", "tasks", "events", "activity", "messages", "documents"];
const SQL_FIELDS = {
    contacts: ["name", "email", "phone", "role", "source", "notes", "created_at"],
    properties: ["address", "city", "price", "beds", "baths", "property_type", "status", "image_id"],
    deals: ["title", "client", "property_address", "value", "stage", "updated_at"],
    tasks: ["title", "related_to", "due_date", "priority", "status"],
    events: ["title", "event_date", "location", "description", "attendee"],
    activity: ["message", "created_at"],
    messages: ["sender", "recipient", "subject", "body", "sent_at", "read"],
    documents: ["owner", "filename", "description", "data_url"]
};
const MIME = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8",
    ".json": "application/json; charset=utf-8",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".ico": "image/x-icon"
};

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
const db = new DatabaseSync(DB_PATH);
const sessions = new Map();

db.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS contacts (
        id INTEGER PRIMARY KEY, name TEXT, email TEXT, phone TEXT, role TEXT,
        source TEXT, notes TEXT, created_at TEXT, payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS properties (
        id INTEGER PRIMARY KEY, address TEXT, city TEXT, price REAL, beds REAL,
        baths REAL, property_type TEXT, status TEXT, image_id INTEGER, payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS deals (
        id INTEGER PRIMARY KEY, title TEXT, client TEXT, property_address TEXT,
        value REAL, stage TEXT, updated_at TEXT, payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS tasks (
        id INTEGER PRIMARY KEY, title TEXT, related_to TEXT, due_date TEXT,
        priority TEXT, status TEXT, payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS events (
        id INTEGER PRIMARY KEY, title TEXT, event_date TEXT, location TEXT,
        description TEXT, attendee TEXT, payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS activity (
        id INTEGER PRIMARY KEY, message TEXT, created_at TEXT, payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS messages (
        id INTEGER PRIMARY KEY, sender TEXT, recipient TEXT, subject TEXT,
        body TEXT, sent_at TEXT, read INTEGER, payload TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS documents (
        id INTEGER PRIMARY KEY, owner TEXT, filename TEXT, description TEXT,
        data_url TEXT, payload TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
        username TEXT PRIMARY KEY,
        salt TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        profile_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS images (
        id INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        uploaded_by TEXT NOT NULL,
        data_url TEXT NOT NULL,
        created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_meta (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_contacts_email ON contacts(email);
    CREATE INDEX IF NOT EXISTS idx_properties_status ON properties(status);
    CREATE INDEX IF NOT EXISTS idx_deals_stage ON deals(stage);
    CREATE INDEX IF NOT EXISTS idx_messages_recipient_read ON messages(recipient, read);
`);

// Treat SQLite as the only source of truth. A missing initialization marker
// must never cause the frontend to recreate demonstration records.
db.prepare(`
    INSERT INTO app_meta (key, value) VALUES ('initialized', 'true')
    ON CONFLICT(key) DO UPDATE SET value = 'true'
`).run();

// Track image ownership by stable username, not display name.
try { db.exec("ALTER TABLE images ADD COLUMN uploaded_by_username TEXT"); } catch (error) {
    if (!String(error.message).includes("duplicate column name")) throw error;
}

function hashPassword(password, salt = crypto.randomBytes(16).toString("hex")) {
    return {
        salt,
        passwordHash: crypto.scryptSync(String(password), salt, 64).toString("hex")
    };
}

function publicUser(row) {
    return { ...JSON.parse(row.profile_json), username: row.username };
}

function getUsers() {
    return db.prepare("SELECT username, profile_json FROM users ORDER BY username")
        .all()
        .map(row => {
            const profile = JSON.parse(row.profile_json);
            // Client profiles do not use a company/brokerage field. Also scrub
            // legacy values so the database itself remains blank for clients.
            if (profile.role === "client" && profile.company) {
                profile.company = "";
                db.prepare("UPDATE users SET profile_json = ? WHERE username = ?")
                    .run(JSON.stringify(profile), row.username);
            }
            return { ...profile, username: row.username };
        });
}

function getState() {
    const state = {};
    for (const name of COLLECTIONS) {
        state[name] = db.prepare(`SELECT payload FROM ${name} ORDER BY id`)
            .all()
            .map(row => JSON.parse(row.payload));
    }
    return state;
}

function getImages() {
    // Clients and agents share image bytes for property/profile display.
    // The Documents image-library UI applies the per-uploader filter; admins
    // are intentionally not given image data by the bootstrap route.
    return db.prepare(`
        SELECT id, name, uploaded_by AS uploadedBy,
                data_url AS dataUrl, created_at AS createdAt,
                uploaded_by_username AS uploadedByUsername
        FROM images
        ORDER BY id DESC
    `).all();
}

<<<<<<< HEAD
function hasAdministrator() {
    return db.prepare("SELECT profile_json FROM users").all().some(row => {
        try { return JSON.parse(row.profile_json).role === "admin"; }
        catch { return false; }
    });
}

function validateNewAdministrator(body) {
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    const fullName = String(body.full_name || "").trim();
    const email = String(body.email || "").trim();
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
        return { error: "Username must be 3–32 characters and use letters, numbers, dots, dashes or underscores." };
    }
    if (password.length < 12) return { error: "Administrator password must contain at least 12 characters." };
    if (!fullName) return { error: "Enter your full name." };
    if (db.prepare("SELECT 1 FROM users WHERE username = ? COLLATE NOCASE").get(username)) {
        return { error: "That username already exists." };
    }
    return { username, password, fullName, email, role: "admin" };
}
=======
function seedUsers() {
    if (db.prepare("SELECT COUNT(*) AS count FROM users").get().count > 0) return;

    const file = path.join(ROOT, "credentials.json");
    if (!fs.existsSync(file)) return;

    const starterUsers = JSON.parse(fs.readFileSync(file, "utf8"));
    const insert = db.prepare(`
        INSERT INTO users (username, salt, password_hash, profile_json)
        VALUES (?, ?, ?, ?)
    `);

    db.exec("BEGIN");
    try {
        for (const user of starterUsers) {
            const { salt, passwordHash } = hashPassword(user.password);
            const profile = {
                id: user.id,
                role: user.role,
                full_name: user.full_name,
                email: user.email || "",
                phone: "",
                company: "",
                bio: "",
                profile_image_id: null
            };
            insert.run(user.username, salt, passwordHash, JSON.stringify(profile));
        }
        db.exec("COMMIT");
    } catch (error) {
        db.exec("ROLLBACK");
        throw error;
    }
}
seedUsers();
>>>>>>> origin/G5SPWSU-Phase3

// Attribute pre-existing sample CRM records to the original starter agent.
for (const table of ["contacts", "deals", "tasks", "events", "activity", "documents"]) {
    const rows = db.prepare(`SELECT id, payload FROM ${table}`).all();
    const update = db.prepare(`UPDATE ${table} SET payload = ? WHERE id = ?`);
    for (const row of rows) {
        const record = JSON.parse(row.payload);
        if (!record.owner_username) {
            record.owner_username = "agent";
            update.run(JSON.stringify(record), row.id);
        }
    }
}

// Normalize legacy activity IDs so the displayed ID and SQLite primary key agree.
// Existing entries retain their chronological order; new entries continue at max + 1.
{
    const rows = db.prepare("SELECT id, payload FROM activity ORDER BY created_at, id").all();
    db.exec("BEGIN");
    try {
        const move = db.prepare("UPDATE activity SET id = ?, payload = ? WHERE id = ?");
        rows.forEach((row, index) => {
            const record = JSON.parse(row.payload);
            record.id = -(index + 1);
            move.run(record.id, JSON.stringify(record), row.id);
        });
        rows.forEach((row, index) => {
            const record = JSON.parse(row.payload);
            record.id = index + 1;
            move.run(record.id, JSON.stringify(record), -(index + 1));
        });
        db.exec("COMMIT");
    } catch (error) { db.exec("ROLLBACK"); throw error; }
}

function sendJson(res, status, value) {
    res.writeHead(status, {
        "Content-Type": "application/json; charset=utf-8",
        "Cache-Control": "no-store"
    });
    res.end(JSON.stringify(value));
}

function readJson(req) {
    return new Promise((resolve, reject) => {
        let raw = "";
        req.on("data", chunk => {
            raw += chunk;
            if (raw.length > 45 * 1024 * 1024) {
                reject(new Error("Request is too large."));
                req.destroy();
            }
        });
        req.on("end", () => {
            if (!raw) return resolve({});
            try { resolve(JSON.parse(raw)); }
            catch { reject(new Error("Request body must be valid JSON.")); }
        });
        req.on("error", reject);
    });
}

function currentUser(req) {
    const token = req.headers["x-clearpath-session"];
    const username = token ? sessions.get(token) : null;
    if (!username) return null;
    const row = db.prepare("SELECT username, profile_json FROM users WHERE username = ?").get(username);
    return row ? publicUser(row) : null;
}

function createSession(username) {
    const token = crypto.randomBytes(32).toString("hex");
    sessions.set(token, username);
    return token;
}

function validateNewAccount(body) {
    const username = String(body.username || "").trim().toLowerCase();
    const password = String(body.password || "");
    const fullName = String(body.full_name || "").trim();
    const email = String(body.email || "").trim();
    const role = String(body.role || "").toLowerCase();
    if (!/^[a-zA-Z0-9._-]{3,32}$/.test(username)) {
        return { error: "Username must be 3–32 characters and use letters, numbers, dots, dashes or underscores." };
    }
    if (password.length < 8) return { error: "Password must contain at least 8 characters." };
    if (!fullName) return { error: "Enter your full name." };
    if (!["agent", "client"].includes(role)) return { error: "Choose Client or Agent." };
    if (db.prepare("SELECT 1 FROM users WHERE username = ? COLLATE NOCASE").get(username)) {
        return { error: "That username already exists." };
    }
    return { username, password, fullName, email, role };
}

function insertUser(account) {
    const { salt, passwordHash } = hashPassword(account.password);
    const profile = {
        id: Date.now(),
        role: account.role,
        full_name: account.fullName,
        email: account.email,
        phone: "",
        company: "",
        bio: "",
        profile_image_id: null
    };
    db.prepare("INSERT INTO users (username, salt, password_hash, profile_json) VALUES (?, ?, ?, ?)")
        .run(account.username, salt, passwordHash, JSON.stringify(profile));
    return { username: account.username, ...profile };
}

function verifyPassword(password, row) {
    const attempted = crypto.scryptSync(String(password || ""), row.salt, 64);
    const stored = Buffer.from(row.password_hash, "hex");
    return attempted.length === stored.length && crypto.timingSafeEqual(attempted, stored);
}

function serveStatic(req, res, pathname) {
    const requested = pathname === "/" ? "/login.html" : decodeURIComponent(pathname);
    const resolved = path.resolve(ROOT, "." + requested);
    if (["/server.js", "/credentials.json", "/package.json", "/.gitignore"].includes(requested)
        || !resolved.startsWith(ROOT + path.sep)
        || resolved.startsWith(path.join(ROOT, "data") + path.sep)) {
        res.writeHead(403);
        return res.end("Forbidden");
    }
    fs.readFile(resolved, (error, content) => {
        if (error) {
            res.writeHead(error.code === "ENOENT" ? 404 : 500);
            return res.end(error.code === "ENOENT" ? "Not found" : "Unable to read file");
        }
        res.writeHead(200, {
            "Content-Type": MIME[path.extname(resolved).toLowerCase()] || "application/octet-stream",
            "X-Content-Type-Options": "nosniff"
        });
        res.end(content);
    });
}

const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://${req.headers.host || "127.0.0.1"}`);
    const pathname = url.pathname;

    try {
        if (pathname.startsWith("/api/")) {
<<<<<<< HEAD
            if (req.method === "GET" && pathname === "/api/setup-status") {
                return sendJson(res, 200, { needsAdministrator: !hasAdministrator() });
            }

            if (req.method === "POST" && pathname === "/api/setup-admin") {
                if (hasAdministrator()) {
                    return sendJson(res, 409, { error: "An administrator has already been created." });
                }
                const body = await readJson(req);
                const account = validateNewAdministrator(body);
                if (account.error) return sendJson(res, 400, { error: account.error });
                const created = insertUser(account);
                return sendJson(res, 201, { user: created, token: createSession(created.username) });
            }

=======
>>>>>>> origin/G5SPWSU-Phase3
            if (req.method === "POST" && pathname === "/api/register") {
                const body = await readJson(req);
                const account = validateNewAccount(body);
                if (account.error) return sendJson(res, 400, { error: account.error });
                const created = insertUser(account);
                return sendJson(res, 201, { user: created, token: createSession(created.username) });
            }

            if (req.method === "POST" && pathname === "/api/login") {
                const body = await readJson(req);
                const row = db.prepare("SELECT * FROM users WHERE username = ? COLLATE NOCASE").get(String(body.username || "").trim().toLowerCase());
                if (!row || !verifyPassword(body.password, row)) {
                    return sendJson(res, 401, { error: "Incorrect username or password." });
                }
                return sendJson(res, 200, { user: publicUser(row), token: createSession(row.username) });
            }

            const user = currentUser(req);
            if (!user) return sendJson(res, 401, { error: "Sign in is required." });

            if (req.method === "POST" && pathname === "/api/logout") {
                sessions.delete(req.headers["x-clearpath-session"]);
                return sendJson(res, 200, { ok: true });
            }

            // Update an existing listing in place. Never implement a status change
            // as a new property insert; the original SQLite row and ID are retained.
            const propertyMatch = pathname.match(/^\/api\/properties\/(\d+)$/);
            if (req.method === "PUT" && propertyMatch) {
                const propertyId = Number(propertyMatch[1]);
                const stored = db.prepare("SELECT payload FROM properties WHERE id = ?").get(propertyId);
                if (!stored) return sendJson(res, 404, { error: "Property listing was not found." });
                const existing = JSON.parse(stored.payload);
                if (user.role !== "admin" && String(existing.owner_username || "").toLowerCase() !== String(user.username).toLowerCase()) {
                    return sendJson(res, 403, { error: "You can only edit your own property listings." });
                }
                const body = await readJson(req);
                const property = {
                    ...existing,
                    address: String(body.address ?? existing.address).trim(),
                    city: String(body.city ?? existing.city).trim(),
                    price: Number(body.price ?? existing.price) || 0,
                    beds: Number(body.beds ?? existing.beds) || 0,
                    baths: Number(body.baths ?? existing.baths) || 0,
                    property_type: user.role === "client" ? "House" : String(body.property_type ?? existing.property_type),
                    status: user.role === "client" ? String(body.status ?? existing.status) : String(body.status ?? existing.status),
                    image_id: body.image_id === undefined ? existing.image_id : (body.image_id ? Number(body.image_id) : null),
                    id: propertyId
                };
                if (!property.address || !property.city) return sendJson(res, 400, { error: "A street address and city are required." });
                if (user.role === "client" && (property.property_type !== "House" || !["Available", "Pending", "Sold"].includes(property.status))) {
                    return sendJson(res, 403, { error: "Clients may update the status of their own House listings to Available, Pending, or Sold." });
                }
                const fields = SQL_FIELDS.properties;
                const values = fields.map(field => property[field] === undefined || property[field] === "" ? null : property[field]);
                const update = db.prepare(`UPDATE properties SET ${fields.map(field => `${field} = ?`).join(", ")}, payload = ? WHERE id = ?`);
                const result = update.run(...values, JSON.stringify(property), propertyId);
                if (Number(result.changes) !== 1) return sendJson(res, 404, { error: "Property listing could not be updated." });
                return sendJson(res, 200, { ok: true, property });
            }

            if (req.method === "DELETE" && propertyMatch) {
                const propertyId = Number(propertyMatch[1]);
                const stored = db.prepare("SELECT payload FROM properties WHERE id = ?").get(propertyId);
                if (!stored) return sendJson(res, 404, { error: "Property listing was not found." });
                const existing = JSON.parse(stored.payload);
                if (user.role !== "admin" && String(existing.owner_username || "").toLowerCase() !== String(user.username).toLowerCase()) {
                    return sendJson(res, 403, { error: "You can only delete your own property listings." });
                }
                const result = db.prepare("DELETE FROM properties WHERE id = ?").run(propertyId);
                return sendJson(res, 200, { ok: true, deleted: Number(result.changes), id: propertyId });
            }

            if (req.method === "POST" && pathname === "/api/properties") {
                if (user.role !== "client") return sendJson(res, 403, { error: "Only client accounts can post houses through this form." });
                const body = await readJson(req);
                if (!String(body.address || "").trim() || !String(body.city || "").trim()) {
                    return sendJson(res, 400, { error: "A street address and city are required." });
                }
                const property = {
                    address: String(body.address).trim(),
                    city: String(body.city).trim(),
                    price: Number(body.price) || 0,
                    beds: Number(body.beds) || 0,
                    baths: Number(body.baths) || 0,
                    property_type: "House",
                    status: "Available",
                    image_id: body.image_id ? Number(body.image_id) : null,
                    owner_username: user.username
                };
                const fields = SQL_FIELDS.properties;
                const columns = [...fields, "payload"];
                const values = fields.map(field => property[field] === undefined || property[field] === "" ? null : property[field]);
                const result = db.prepare(`INSERT INTO properties (${columns.join(", ")}) VALUES (${columns.map(() => "?").join(", ")})`)
                    .run(...values, JSON.stringify(property));
                property.id = Number(result.lastInsertRowid);
                db.prepare("UPDATE properties SET payload = ? WHERE id = ?").run(JSON.stringify(property), property.id);
                return sendJson(res, 201, { ok: true, property });
            }

            if (req.method === "GET" && pathname === "/api/bootstrap") {
                const state = getState();
                const allUsers = getUsers();
                const visibleUsers = allUsers;
                if (user.role === "client") {
                    state.contacts = [];
                    state.deals = [];
                    state.tasks = [];
                    state.events = [];
                    state.activity = [];
                    state.messages = state.messages.filter(record => record.sender === user.username || record.recipient === user.username);
                    state.documents = [];
                } else if (user.role === "agent") {
                    state.contacts = state.contacts.filter(record => record.owner_username === user.username);
                    state.deals = state.deals.filter(record => record.owner_username === user.username);
                    state.tasks = state.tasks.filter(record => record.owner_username === user.username);
                    state.events = state.events.filter(record => record.owner_username === user.username);
                    state.activity = state.activity.filter(record => record.owner_username === user.username);
                    state.messages = state.messages.filter(record => record.sender === user.username || record.recipient === user.username);
                    state.documents = state.documents.filter(record => record.owner_username === user.username);
                }
                return sendJson(res, 200, {
                    state,
                    users: visibleUsers,
                    images: user.role === "admin" ? [] : getImages(),
                    initialized: db.prepare("SELECT value FROM app_meta WHERE key = 'initialized'").get()?.value === "true"
                });
            }

            if (req.method === "PUT" && pathname === "/api/state") {
                const body = await readJson(req);
<<<<<<< HEAD
                for (const deal of (body.deals || [])) {
                    const stored = db.prepare("SELECT payload FROM deals WHERE id = ?").get(Number(deal.id));
                    if (!stored) continue;
                    const previousDeal = JSON.parse(stored.payload);
                    if (previousDeal.stage === deal.stage) continue;
                    if (!canTransitionDeal(previousDeal.stage, deal.stage, user.role)) {
                        const message = previousDeal.stage === "Escalated" && deal.stage === "Closed Won"
                            ? "Only an administrator may resolve an escalated deal."
                            : `Invalid deal transition: ${previousDeal.stage} → ${deal.stage}.`;
                        return sendJson(res, 403, { error: message });
                    }
                }
=======
>>>>>>> origin/G5SPWSU-Phase3
                if (user.role === "client") {
                    const forbidden = ["contacts", "deals", "tasks", "events", "activity", "documents"];
                    if (forbidden.some(name => Array.isArray(body[name]) && body[name].length)) {
                        return sendJson(res, 403, { error: "Client accounts can only create property listings." });
                    }
                    for (const property of (body.properties || [])) {
                        const stored = db.prepare("SELECT payload FROM properties WHERE id = ?").get(Number(property.id));
                        if (stored) {
                            const oldProperty = JSON.parse(stored.payload);
                            const incoming = { ...property };
                            delete incoming.owner_username;
                            const previous = { ...oldProperty };
                            delete previous.owner_username;
                            if (JSON.stringify(incoming) === JSON.stringify(previous)) continue;
                            if (oldProperty.owner_username !== user.username) {
                                return sendJson(res, 403, { error: "You may only manage your own house listings." });
                            }
                            if (String(property.property_type || "House") !== "House") {
                                return sendJson(res, 403, { error: "Client accounts may only post houses." });
                            }
                            if (!["Available", "Pending", "Sold"].includes(String(property.status || "Available"))) {
                                return sendJson(res, 403, { error: "Client listings may be Available, Pending, or Sold." });
                            }
                        } else {
                            if (String(property.property_type || "House") !== "House") {
                                return sendJson(res, 403, { error: "Client accounts may only post houses." });
                            }
                            if (String(property.status || "Available") !== "Available") {
                                return sendJson(res, 403, { error: "New client listings must be public and available." });
                            }
                            property.owner_username = user.username;
                        }
                    }
                    for (const message of (body.messages || [])) {
                        if (message.sender !== user.username && message.recipient !== user.username) {
                            return sendJson(res, 403, { error: "You can only access your own messages." });
                        }
                        if (message.sender !== user.username) {
                            const stored = db.prepare("SELECT payload FROM messages WHERE id = ?").get(Number(message.id));
                            if (!stored) return sendJson(res, 403, { error: "You cannot create messages from another account." });
                            const existing = JSON.parse(stored.payload);
                            const incoming = { ...message };
                            const previous = { ...existing };
                            delete incoming.read;
                            delete previous.read;
                            if (JSON.stringify(incoming) !== JSON.stringify(previous)) {
                                return sendJson(res, 403, { error: "You may only mark received messages as read." });
                            }
                        }
                    }
                } else if (user.role === "agent") {
                    const allowed = ["contacts", "deals", "tasks", "events", "activity", "messages", "documents"];
                    for (const name of allowed) {
                        if (!Array.isArray(body[name])) continue;
                        for (const record of body[name]) {
                            if (["contacts", "deals", "tasks", "events", "activity", "documents"].includes(name)) {
                                if (record.owner_username && record.owner_username !== user.username) {
                                    return sendJson(res, 403, { error: "You cannot modify another agent's records." });
                                }
                                record.owner_username = user.username;
                            } else if (name === "messages" && record.sender !== user.username && record.recipient !== user.username) {
                                return sendJson(res, 403, { error: "You can only access your own messages." });
                            }
                        }
                    }
                    for (const property of (body.properties || [])) {
                        const stored = db.prepare("SELECT payload FROM properties WHERE id = ?").get(Number(property.id));
                        if (!stored || JSON.stringify(property) !== JSON.stringify(JSON.parse(stored.payload))) {
                            return sendJson(res, 403, { error: "Agents can browse public listings but cannot post or edit them." });
                        }
                    }
                }
                db.exec("BEGIN");
                try {
                    for (const name of COLLECTIONS) {
                        // Properties are managed only through the dedicated
                        // POST/PUT/DELETE routes. Never replace a collection snapshot:
                        // that old pattern could reinsert a sold listing as a second row.
                        if (name === "properties") continue;
                        if (!Array.isArray(body[name])) continue;
                        // Agents only browse the shared property marketplace; never delete their own or others' listings during workspace sync.
                        if (user.role === "agent" && name === "properties") continue;
                        if (user.role === "admin") {
                            db.prepare(`DELETE FROM ${name}`).run();
                        } else {
                            db.prepare(`DELETE FROM ${name} WHERE json_extract(payload, '$.owner_username') = ?`).run(user.username);
                            if (name === "messages") {
                                db.prepare("DELETE FROM messages WHERE sender = ? OR recipient = ?").run(user.username, user.username);
                            }
                        }
                        if (user.role === "client" && !["properties", "messages"].includes(name)) continue;
                        const fields = SQL_FIELDS[name];
                        const columns = ["id", ...fields, "payload"];
                        const placeholders = columns.map(() => "?").join(", ");
                        const insert = db.prepare(`INSERT INTO ${name} (${columns.join(", ")}) VALUES (${placeholders})`);
                        let records = body[name];
                        if (user.role !== "admin") {
                            if (name === "messages") {
                                records = records.filter(item => item.sender === user.username || item.recipient === user.username);
                            } else {
                                records = records.filter(item => item.owner_username === user.username);
                            }
                        }
                        for (const item of records) {
                            // IDs are allocated centrally by SQLite. Browser-side IDs are only temporary
                            // and can collide when users see different subsets of shared tables.
                            if (user.role !== "admin") {
                                item.id = Number(db.prepare(`SELECT COALESCE(MAX(id), 0) AS max_id FROM ${name}`).get().max_id) + 1;
                            }
                            const id = Number(item.id);
                            if (!Number.isSafeInteger(id)) throw new Error(`Invalid record ID in ${name}.`);
                            const values = fields.map(field => {
                                const value = field === "data_url" ? item.dataUrl : item[field];
                                if (field === "read") return value ? 1 : 0;
                                return value === undefined || value === "" ? null : value;
                            });
                            insert.run(id, ...values, JSON.stringify(item));
                        }
                    }
                    db.prepare(`
                        INSERT INTO app_meta (key, value) VALUES ('initialized', 'true')
                        ON CONFLICT(key) DO UPDATE SET value = 'true'
                    `).run();
                    db.exec("COMMIT");
                    return sendJson(res, 200, { ok: true, savedAt: new Date().toISOString() });
                } catch (error) {
                    db.exec("ROLLBACK");
                    return sendJson(res, 400, { error: error.message });
                }
            }

            if (req.method === "DELETE" && pathname.startsWith("/api/admin/collections/")) {
                if (user.role !== "admin") return sendJson(res, 403, { error: "Administrator access is required." });
                const collection = decodeURIComponent(pathname.slice("/api/admin/collections/".length));
                if (![...COLLECTIONS, "images"].includes(collection)) return sendJson(res, 400, { error: "Unknown database collection." });
                const result = db.prepare(`DELETE FROM ${collection}`).run();
                return sendJson(res, 200, { ok: true, deleted: Number(result.changes), collection });
            }

            if (req.method === "DELETE" && pathname.startsWith("/api/admin/records/")) {
                if (user.role !== "admin") return sendJson(res, 403, { error: "Administrator access is required." });
                const parts = pathname.slice("/api/admin/records/".length).split("/");
                const collection = decodeURIComponent(parts[0] || "");
                const id = Number(parts[1]);
                if (![...COLLECTIONS, "images"].includes(collection) || !Number.isSafeInteger(id)) {
                    return sendJson(res, 400, { error: "Invalid collection or record ID." });
                }
                const result = db.prepare(`DELETE FROM ${collection} WHERE id = ?`).run(id);
                if (!result.changes) return sendJson(res, 404, { error: "Record was not found; nothing was removed." });
                return sendJson(res, 200, { ok: true, deleted: Number(result.changes), collection, id });
            }

            if (req.method === "DELETE" && pathname.startsWith("/api/admin/users/")) {
                if (user.role !== "admin") return sendJson(res, 403, { error: "Administrator access is required." });
                const username = decodeURIComponent(pathname.slice("/api/admin/users/".length));
                if (username === user.username) return sendJson(res, 400, { error: "You cannot delete the account currently signed in." });
                const target = db.prepare("SELECT profile_json FROM users WHERE username = ?").get(username);
                if (!target) return sendJson(res, 404, { error: "Account not found." });
                if (JSON.parse(target.profile_json).role === "admin" && db.prepare("SELECT COUNT(*) AS count FROM users WHERE json_extract(profile_json, '$.role') = 'admin'").get().count <= 1) {
                    return sendJson(res, 400, { error: "The last administrator account cannot be deleted." });
                }
                db.prepare("DELETE FROM users WHERE username = ?").run(username);
                return sendJson(res, 200, { ok: true, username });
            }

            if (req.method === "POST" && pathname === "/api/users") {
                if (user.role !== "admin") return sendJson(res, 403, { error: "Administrator access is required." });
                const body = await readJson(req);
                const account = validateNewAccount(body);
                if (account.error) return sendJson(res, 400, { error: account.error });
                const created = insertUser(account);
                return sendJson(res, 201, { user: created });
            }

            if (req.method === "PUT" && pathname.startsWith("/api/users/")) {
                const username = decodeURIComponent(pathname.slice("/api/users/".length));
                if (username !== user.username) return sendJson(res, 403, { error: "You can only update your own profile." });
                const body = await readJson(req);
                const row = db.prepare("SELECT * FROM users WHERE username = ?").get(username);
                const profile = JSON.parse(row.profile_json);
                for (const field of ["full_name", "email", "phone", "company", "bio", "profile_image_id"]) {
                    if (Object.hasOwn(body, field)) profile[field] = body[field];
                }
                // Enforce client privacy server-side; never store a brokerage value.
                if (profile.role === "client") profile.company = "";
                db.prepare("UPDATE users SET profile_json = ? WHERE username = ?")
                    .run(JSON.stringify(profile), username);
                return sendJson(res, 200, { user: { username, ...profile } });
            }

            if (req.method === "POST" && pathname === "/api/change-password") {
                const body = await readJson(req);
                const row = db.prepare("SELECT * FROM users WHERE username = ?").get(user.username);
                if (!verifyPassword(body.current_password, row)) {
                    return sendJson(res, 400, { error: "Current password is incorrect." });
                }
                if (String(body.new_password || "").length < 6) {
                    return sendJson(res, 400, { error: "Use at least 6 characters for the new password." });
                }
                const { salt, passwordHash } = hashPassword(body.new_password);
                db.prepare("UPDATE users SET salt = ?, password_hash = ? WHERE username = ?")
                    .run(salt, passwordHash, user.username);
                return sendJson(res, 200, { ok: true });
            }

            if (req.method === "POST" && pathname === "/api/images") {
                const body = await readJson(req);
                if (!String(body.dataUrl || "").startsWith("data:image/")) {
                    return sendJson(res, 400, { error: "A valid image is required." });
                }
                const result = db.prepare(`
                    INSERT INTO images (name, uploaded_by, data_url, created_at, uploaded_by_username)
                    VALUES (?, ?, ?, ?, ?)
                `).run(String(body.name || "Uploaded image"), user.full_name, body.dataUrl, new Date().toISOString(), user.username);
                const image = db.prepare(`
                    SELECT id, name, uploaded_by AS uploadedBy,
                            data_url AS dataUrl, created_at AS createdAt,
                            uploaded_by_username AS uploadedByUsername
                    FROM images WHERE id = ?
                `).get(result.lastInsertRowid);
                return sendJson(res, 201, { image });
            }

            if (req.method === "DELETE" && pathname.startsWith("/api/images/")) {
                const id = Number(pathname.slice("/api/images/".length));
                if (!Number.isSafeInteger(id)) return sendJson(res, 400, { error: "Invalid image ID." });
                const image = db.prepare("SELECT uploaded_by_username FROM images WHERE id = ?").get(id);
                if (!image) return sendJson(res, 404, { error: "Image not found." });
                if (user.role !== "admin" && image.uploaded_by_username !== user.username) {
                    return sendJson(res, 403, { error: "You can only remove images that you uploaded." });
                }
                const result = db.prepare("DELETE FROM images WHERE id = ?").run(id);
                return sendJson(res, 200, { ok: true, deleted: Number(result.changes) });
            }

            return sendJson(res, 404, { error: "API route not found." });
        }

        if (req.method !== "GET" && req.method !== "HEAD") {
            res.writeHead(405);
            return res.end("Method not allowed");
        }
        return serveStatic(req, res, pathname);
    } catch (error) {
        console.error(error);
        return sendJson(res, 500, { error: error.message || "Unexpected server error." });
    }
});

server.listen(PORT, "127.0.0.1", () => {
    console.log(`Clearpath CRM is running at http://127.0.0.1:${PORT}`);
    console.log(`Local SQLite database: ${DB_PATH}`);
    console.log("Keep this terminal window open while using the CRM.");
});
