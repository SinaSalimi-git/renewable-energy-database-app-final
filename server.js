// Renewable Energy Management System - web server
// Browser (public/) --fetch--> Express (this file) --pg--> PostgreSQL (Supabase)
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");
const express = require("express");
const pool = require("./db");
const { TABLES, LOOKUPS, STAFF, MGMT } = require("./tables");

const app = express();
const PORT = Number(process.env.PORT || 3000);
const PROD = process.env.NODE_ENV === "production";
const SESSION_HOURS = 8;

let SECRET = process.env.SESSION_SECRET;
if (!SECRET) {
  SECRET = crypto.randomBytes(32).toString("hex");
  console.warn("SESSION_SECRET is not set: using a random one (everyone is logged out when the server restarts).");
}

app.disable("x-powered-by");
app.set("trust proxy", 1);
app.use(express.json({ limit: "100kb" }));
app.use((_req, res, next) => { res.set("X-Content-Type-Options", "nosniff"); next(); });

/* ------------------------------------------------------------------ sessions */
// Signed cookie: base64url(JSON payload) + "." + HMAC-SHA256. No server-side session store needed.
const sign = p => crypto.createHmac("sha256", SECRET).update(p).digest("base64url");

function makeToken(user) {
  const payload = Buffer.from(JSON.stringify({
    uid: user.user_id, name: user.username, group: user.group_name,
    employee_id: user.employee_id, customer_id: user.customer_id,
    exp: Date.now() + SESSION_HOURS * 3600 * 1000
  })).toString("base64url");
  return payload + "." + sign(payload);
}

function readUser(req) {
  const raw = (req.headers.cookie || "").split(";").map(s => s.trim()).find(s => s.startsWith("session="));
  if (!raw) return null;
  const [payload, sig] = raw.slice(8).split(".");
  if (!payload || !sig) return null;
  const good = Buffer.from(sign(payload)), got = Buffer.from(sig);
  if (good.length !== got.length || !crypto.timingSafeEqual(good, got)) return null;
  try {
    const u = JSON.parse(Buffer.from(payload, "base64url").toString());
    return u.exp > Date.now() ? u : null;
  } catch { return null; }
}

function setCookie(res, value, maxAgeSec) {
  res.append("Set-Cookie", `session=${value}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAgeSec}${PROD ? "; Secure" : ""}`);
}

// Middleware: must be logged in, and (optionally) belong to one of the groups.
const need = (...groups) => (req, res, next) => {
  const u = readUser(req);
  if (!u) return res.status(401).json({ error: "Please log in." });
  if (groups.length && !groups.includes(u.group)) return res.status(403).json({ error: "Your user group is not allowed to do this." });
  req.user = u; next();
};

/* ------------------------------------------------------------------ helpers */
function dbError(e, res) {
  console.error("DB error:", e.code, e.message);
  const msg = {
    "23503": "This row is still used by other data, or points to a row that does not exist.",
    "23505": "A row with the same key or unique value already exists.",
    "23502": "A required field is empty.",
    "23514": "A value breaks a rule of the table (check constraint).",
    "22P02": "A value has the wrong format.",
    "22007": "A date has the wrong format.",
    "22008": "A date is out of range."
  }[e.code];
  if (e.code === "P0001") return res.status(400).json({ error: e.message });       // RAISE EXCEPTION from our PL/pgSQL code
  if (msg) return res.status(e.code === "23503" || e.code === "23505" ? 409 : 400).json({ error: msg, detail: e.detail });
  return res.status(500).json({ error: "Database error", detail: e.code || e.message });
}

function coerce(col, v) {
  if (col.type === "number") {
    const n = Number(v);
    if (!Number.isFinite(n)) { const err = new Error(`${col.label}: not a number`); err.status = 400; throw err; }
    return n;
  }
  if (col.type === "bool") return v === true || v === "true";
  return String(v);
}
const isEmpty = v => v === undefined || v === null || v === "";
const cfgOf = (req, res) => {
  const cfg = TABLES[req.params.table];
  if (!cfg || !Object.prototype.hasOwnProperty.call(TABLES, req.params.table)) { res.status(404).json({ error: "Unknown table" }); return null; }
  return cfg;
};

/* ------------------------------------------------------------------ login */
const attempts = new Map();   // simple brute-force limiter: 10 tries / 15 min per ip+username
function tooMany(key) {
  const now = Date.now(), list = (attempts.get(key) || []).filter(t => now - t < 15 * 60 * 1000);
  attempts.set(key, list); return list.length >= 10;
}

app.post("/api/login", async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: "Enter username and password." });
  const key = req.ip + "|" + String(username).toLowerCase();
  if (tooMany(key)) return res.status(429).json({ error: "Too many attempts. Try again in 15 minutes." });
  try {
    const r = await pool.query("SELECT * FROM authenticate_user($1, $2)", [String(username), String(password)]);  // PL/pgSQL function
    if (!r.rows.length) { attempts.get(key).push(Date.now()); return res.status(401).json({ error: "Wrong username or password." }); }
    attempts.delete(key);
    setCookie(res, makeToken(r.rows[0]), SESSION_HOURS * 3600);
    res.json({ username: r.rows[0].username, group: r.rows[0].group_name });
  } catch (e) { dbError(e, res); }
});

app.post("/api/logout", (_req, res) => { setCookie(res, "", 0); res.json({ ok: true }); });
app.get("/api/me", need(), (req, res) => res.json({ username: req.user.name, group: req.user.group }));
app.get("/api/health", async (_req, res) => {
  try { await pool.query("SELECT 1"); res.json({ ok: true }); }
  catch (e) { res.status(503).json({ ok: false, error: e.code || e.message }); }
});

/* ------------------------------------------------------------------ dashboard data (admin + manager) */
const DASH = ["energy_type", "power_plant", "generation_unit", "employee", "production_log", "weather_log",
              "maintenance", "performs", "customer", "contract", "invoice"];
app.get("/api/data", need(...MGMT), async (_req, res) => {
  try {
    const out = {};
    await Promise.all(DASH.map(async t => { out[t] = (await pool.query(`SELECT * FROM ${t}`)).rows; }));
    res.set("Cache-Control", "no-store").json(out);
  } catch (e) { dbError(e, res); }
});

/* ------------------------------------------------------------------ metadata for the Manage screens */
app.get("/api/meta", need(), (req, res) => {
  const g = req.user.group, tables = {};
  for (const [name, c] of Object.entries(TABLES)) {
    if (!c.read.includes(g)) continue;
    tables[name] = { title: c.title, group: c.group, pk: c.pk, serial: !!c.serial, cols: c.cols.map(({ wrap, db, ...rest }) => rest), canWrite: c.write.includes(g) };
  }
  res.json({
    user: { username: req.user.name, group: g },
    tables,
    reports: REPORT_GROUPS.includes(g),
    actions: MGMT.includes(g)
  });
});

app.get("/api/lookup/:name", need(), async (req, res) => {
  const l = Object.prototype.hasOwnProperty.call(LOOKUPS, req.params.name) ? LOOKUPS[req.params.name] : null;
  if (!l) return res.status(404).json({ error: "Unknown lookup" });
  if (!l.groups.includes(req.user.group)) return res.status(403).json({ error: "Not allowed" });
  try {
    const isCust = req.user.group === "customer" && l.customerSql;      // customers only see their own rows
    res.json((await pool.query(isCust ? l.customerSql : l.sql, isCust ? [req.user.customer_id] : [])).rows);
  } catch (e) { dbError(e, res); }
});

/* ------------------------------------------------------------------ generic CRUD */
app.get("/api/t/:table", need(), async (req, res) => {
  const cfg = cfgOf(req, res); if (!cfg) return;
  if (!cfg.read.includes(req.user.group)) return res.status(403).json({ error: "Not allowed" });
  try {
    let where = "", params = [];
    if (req.user.group === "customer") { where = " WHERE " + cfg.customerFilter; params = [req.user.customer_id]; }
    const r = await pool.query(`SELECT ${cfg.select || "*"} FROM ${req.params.table}${where} ORDER BY ${cfg.order}`, params);
    res.set("Cache-Control", "no-store").json(r.rows);
  } catch (e) { dbError(e, res); }
});

// INSERT.  Empty fields are left out so the column DEFAULT (or NULL) applies.
app.post("/api/t/:table", need(), async (req, res) => {
  const cfg = cfgOf(req, res); if (!cfg) return;
  if (!cfg.write.includes(req.user.group)) return res.status(403).json({ error: "Not allowed" });
  try {
    const values = (req.body && req.body.values) || {}, names = [], ph = [], params = [];
    for (const c of cfg.cols) {
      if (c.readonly || isEmpty(values[c.name])) continue;
      params.push(coerce(c, values[c.name]));
      names.push(c.db || c.name);
      ph.push(c.wrap ? c.wrap("$" + params.length) : "$" + params.length);
    }
    if (!names.length) return res.status(400).json({ error: "Nothing to insert." });
    const r = await pool.query(`INSERT INTO ${req.params.table} (${names.join(", ")}) VALUES (${ph.join(", ")}) RETURNING ${cfg.pk.join(", ")}`, params);
    res.status(201).json(r.rows[0]);
  } catch (e) { e.status ? res.status(e.status).json({ error: e.message }) : dbError(e, res); }
});

// UPDATE one row. Body: { pk: {col: value}, values: {col: value} }.  Empty value -> NULL.
app.put("/api/t/:table", need(), async (req, res) => {
  const cfg = cfgOf(req, res); if (!cfg) return;
  if (!cfg.write.includes(req.user.group)) return res.status(403).json({ error: "Not allowed" });
  try {
    const pk = (req.body && req.body.pk) || {}, values = (req.body && req.body.values) || {};
    if (cfg.pk.some(k => isEmpty(pk[k]))) return res.status(400).json({ error: "Missing primary key." });
    const sets = [], params = [];
    for (const c of cfg.cols) {
      if (c.readonly || cfg.pk.includes(c.name) || !(c.name in values)) continue;
      if (c.type === "password" && isEmpty(values[c.name])) continue;         // empty password = keep the old one
      if (isEmpty(values[c.name])) { sets.push(`${c.db || c.name} = NULL`); continue; }
      params.push(coerce(c, values[c.name]));
      sets.push(`${c.db || c.name} = ${c.wrap ? c.wrap("$" + params.length) : "$" + params.length}`);
    }
    if (!sets.length) return res.status(400).json({ error: "Nothing to update." });
    const where = cfg.pk.map(k => { params.push(pk[k]); return `${k} = $${params.length}`; }).join(" AND ");
    const r = await pool.query(`UPDATE ${req.params.table} SET ${sets.join(", ")} WHERE ${where}`, params);
    if (!r.rowCount) return res.status(404).json({ error: "Row not found." });
    res.json({ ok: true });
  } catch (e) { e.status ? res.status(e.status).json({ error: e.message }) : dbError(e, res); }
});

// DELETE one row. Body: { pk: {col: value} }
app.delete("/api/t/:table", need(), async (req, res) => {
  const cfg = cfgOf(req, res); if (!cfg) return;
  if (!cfg.write.includes(req.user.group)) return res.status(403).json({ error: "Not allowed" });
  try {
    const pk = (req.body && req.body.pk) || {};
    if (cfg.pk.some(k => isEmpty(pk[k]))) return res.status(400).json({ error: "Missing primary key." });
    if (req.params.table === "app_user" && Number(pk.user_id) === req.user.uid) return res.status(400).json({ error: "You cannot delete your own account." });
    const params = cfg.pk.map(k => pk[k]);
    const r = await pool.query(`DELETE FROM ${req.params.table} WHERE ${cfg.pk.map((k, i) => `${k} = $${i + 1}`).join(" AND ")}`, params);
    if (!r.rowCount) return res.status(404).json({ error: "Row not found." });
    res.json({ ok: true });
  } catch (e) { dbError(e, res); }
});

/* ------------------------------------------------------------------ reports = the SQL files in queries/ */
function loadReports() {
  const dir = path.join(__dirname, "queries");
  return fs.readdirSync(dir).filter(f => /^Q\d+\.sql$/i.test(f))
    .sort((a, b) => parseInt(a.slice(1)) - parseInt(b.slice(1)))
    .map(f => {
      const sql = fs.readFileSync(path.join(dir, f), "utf8");
      const m = sql.match(/^--\s*Q\d+\.\s*(.*)$/m);
      return { id: f.replace(/\.sql$/i, ""), title: m ? m[1].trim() : f, sql };
    });
}
const REPORTS = loadReports();
const REPORT_GROUPS = ["admin", "manager", "engineer"];

app.get("/api/reports", need(...REPORT_GROUPS), (_req, res) => res.json(REPORTS.map(({ id, title }) => ({ id, title }))));

app.get("/api/reports/:id", need(...REPORT_GROUPS), async (req, res) => {
  const rep = REPORTS.find(r => r.id === req.params.id);
  if (!rep) return res.status(404).json({ error: "Unknown report" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN READ ONLY");
    const r = await client.query(rep.sql);
    await client.query("ROLLBACK");
    res.json({ id: rep.id, title: rep.title, sql: rep.sql, columns: r.fields.map(f => f.name), rows: r.rows });
  } catch (e) { await client.query("ROLLBACK").catch(() => {}); dbError(e, res); }
  finally { client.release(); }
});

/* ------------------------------------------------------------------ calls to the PL/pgSQL code (admin + manager) */
app.post("/api/proc/create-invoice", need(...MGMT), async (req, res) => {
  const { contract_id, kwh, due_days } = req.body || {};
  if (isEmpty(contract_id) || isEmpty(kwh)) return res.status(400).json({ error: "Contract and kWh are required." });
  try {
    const r = await pool.query("CALL create_invoice($1::int, $2::numeric, $3::int, NULL::int)",
      [Number(contract_id), Number(kwh), isEmpty(due_days) ? 30 : Number(due_days)]);
    const id = r.rows[0] && r.rows[0].p_invoice_id;
    const inv = (await pool.query("SELECT * FROM invoice WHERE invoice_id = $1", [id])).rows[0];
    res.status(201).json({ message: `Invoice #${id} created.`, invoice: inv });
  } catch (e) { dbError(e, res); }
});

app.post("/api/proc/mark-paid", need(...MGMT), async (req, res) => {
  const { invoice_id, paid_date } = req.body || {};
  if (isEmpty(invoice_id)) return res.status(400).json({ error: "Invoice is required." });
  try {
    await pool.query("CALL mark_invoice_paid($1::int, COALESCE($2::date, CURRENT_DATE))", [Number(invoice_id), isEmpty(paid_date) ? null : paid_date]);
    res.json({ message: `Invoice #${invoice_id} marked as paid.` });
  } catch (e) { dbError(e, res); }
});

app.get("/api/proc/co2", need(...MGMT), async (req, res) => {
  const { plant_id, from, to } = req.query;
  if (isEmpty(plant_id) || isEmpty(from) || isEmpty(to)) return res.status(400).json({ error: "Plant, from and to are required." });
  try {
    const r = await pool.query("SELECT plant_co2_saved_tonnes($1::int, $2::date, $3::date) AS tonnes", [Number(plant_id), from, to]);
    res.json({ tonnes: r.rows[0].tonnes });
  } catch (e) { dbError(e, res); }
});

app.get("/api/proc/overdue", need(...MGMT), async (_req, res) => {
  try { res.json((await pool.query("SELECT * FROM get_overdue_invoices()")).rows); } catch (e) { dbError(e, res); }
});

/* ------------------------------------------------------------------ pages */
app.get("/", (req, res) => {
  const u = readUser(req);
  if (!u) return res.redirect("/login.html");
  res.redirect(MGMT.includes(u.group) ? "/index.html" : "/manage.html");
});
app.use(express.static(path.join(__dirname, "public"), { index: false }));

app.use((err, _req, res, _next) => {                       // bad JSON etc.
  console.error(err.message);
  res.status(err.status || 500).json({ error: err.status === 400 ? "Bad request" : "Server error" });
});

app.listen(PORT, () => console.log(`Renewable Energy app running on port ${PORT}`));
