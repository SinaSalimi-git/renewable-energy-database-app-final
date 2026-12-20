// PostgreSQL connection (Supabase, Render, Railway or a local server).
// Set DATABASE_URL in .env (local) or in the host's environment variables (cloud).
const { Pool, types } = require("pg");

// Return values in the same shape the front end expects:
types.setTypeParser(1082, v => v);                                  // DATE    -> 'YYYY-MM-DD' string
types.setTypeParser(1700, v => (v === null ? null : parseFloat(v))); // NUMERIC -> number
types.setTypeParser(20,   v => (v === null ? null : parseInt(v, 10))); // BIGINT (COUNT, SUM of ints) -> number

if (!process.env.DATABASE_URL) {
  console.error("DATABASE_URL is not set. Copy .env.example to .env and fill it in (see README).");
}

const isLocal = /@(localhost|127\.0\.0\.1)/.test(process.env.DATABASE_URL || "");
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: isLocal || process.env.DB_SSL === "false" ? false : { rejectUnauthorized: false }, // Supabase needs SSL
  max: 5
});

pool.on("error", e => console.error("Unexpected DB pool error:", e.message));
module.exports = pool;
