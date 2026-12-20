# DDL

`schema.sql` creates the 14 tables with primary keys, foreign keys, CHECK constraints, UNIQUE constraints and default values.
It starts with `DROP TABLE IF EXISTS ... CASCADE`, so it can be re-run at any time (this **deletes all data**).

Run order for the whole database: `ddl/schema.sql` → `dml/data.sql` → `plsql/plsql_blocks.sql` → `dml/seed_users.sql`.
The command `npm run setup-db -- --yes` runs these four files in this order.
