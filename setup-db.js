// Builds the whole database from the SQL files:  npm run setup-db -- --yes
// ddl/schema.sql (DROPS and recreates all tables!) -> dml/data.sql -> plsql/plsql_blocks.sql -> dml/seed_users.sql
const fs = require("fs");
const path = require("path");
const { Client } = require("pg");

if (!process.argv.includes("--yes")) {
  console.error("This DROPS and recreates every table in the database from DATABASE_URL.\nRun again with:  npm run setup-db -- --yes");
  process.exit(1);
}
if (!process.env.DATABASE_URL) { console.error("DATABASE_URL is not set."); process.exit(1); }

const FILES = ["ddl/schema.sql", "dml/data.sql", "plsql/plsql_blocks.sql", "dml/seed_users.sql"];
const isLocal = /@(localhost|127\.0\.0\.1)/.test(process.env.DATABASE_URL);

(async () => {
  const client = new Client({
    connectionString: process.env.DATABASE_URL,
    ssl: isLocal || process.env.DB_SSL === "false" ? false : { rejectUnauthorized: false }
  });
  await client.connect();
  for (const f of FILES) {
    await client.query(fs.readFileSync(path.join(__dirname, f), "utf8"));   // no parameters -> several statements allowed
    console.log("ran", f);
  }
  await client.end();
  console.log("Database ready.");
})().catch(e => { console.error("Setup failed:", e.message); process.exit(1); });
