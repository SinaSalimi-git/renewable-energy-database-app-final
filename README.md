# Renewable Energy Management System

CMPE344 Database Management Systems and Programming II, Term Project, Cyprus International University

A database and web application for managing renewable energy plants: generation units, production and weather logs, staff,
maintenance, customers, contracts and invoices. PostgreSQL (Supabase) database, Node.js/Express back end, browser front end.

## Team

| Member | Student no. | GitHub | Role |
| --- | --- | --- | --- |
| Sina Salimi | _number_ | _username_ | _role_ |
| _name_ | _number_ | _username_ | _role_ |
| _name_ | _number_ | _username_ | _role_ |
| _name_ | _number_ | _username_ | _role_ |

## What the project contains (mapped to the project brief)

| Requirement | Where |
| --- | --- |
| At least 6 tables, primary/foreign keys, constraints, defaults | `ddl/schema.sql`: 14 tables |
| ER diagram + relational model | `erd/` |
| User table for login + user groups with different roles | `user_group`, `app_user`; login page; role rules in `tables.js` (see Roles) |
| Insert / update / delete queries | `dml/` and the Manage screens |
| At least 5 windows managing 6 tables (insert, update, delete) | `public/manage.html`: 11 business tables + users, one screen each |
| 5-7 SQL queries shown on the client side | `queries/Q1-Q15.sql`, shown in **Manage data → Reports** |
| At least 5 PL/SQL blocks | `plsql/plsql_blocks.sql`: 5 functions/procedures + 3 triggers (PL/pgSQL) |
| Cloud database + deployed web app | Supabase + Render (see Deploy) |
| GitHub with ERD, DDL, DML, queries, GUI code | this repository |
| Report | `report/REPORT.md` |

## Roles (user groups)

| Group | Can do |
| --- | --- |
| `admin` | Everything: all tables, users, audit log, dashboard, reports, billing actions |
| `manager` | Full access to all business data, dashboard, reports, billing actions, audit log. No user management |
| `engineer` | Add/edit/delete generation units, maintenance, production and weather logs. Read plants and energy types. Reports. No salaries, customers or invoices |
| `technician` | Same data screens as the engineer, but no reports |
| `customer` | Read-only view of their own customer record, contracts and invoices |

Demo accounts (created by `dml/seed_users.sql`, **change them before any real use**):

| Username | Password | Group |
| --- | --- | --- |
| admin | Admin#2026 | admin |
| manager1 | Manager#2026 | manager |
| engineer1 | Engineer#2026 | engineer |
| tech1 | Tech#2026 | technician |
| customer1 | Customer#2026 | customer (Hotel Aphrodite) |

Passwords are stored as bcrypt hashes (`crypt()` / `gen_salt('bf')` from pgcrypto). Every request is checked on the server against
the user's group; hiding a button in the browser is never the only protection.

## Run it

Needs Node.js 20+ and a PostgreSQL database (Supabase, or a local one).

1. **Create the database.** Either paste these four files into the Supabase SQL editor, in this order:
   `ddl/schema.sql` → `dml/data.sql` → `plsql/plsql_blocks.sql` → `dml/seed_users.sql`
   or let the script do it: set `DATABASE_URL` in `.env`, then `npm run setup-db -- --yes` (it drops and recreates the tables).
2. **Configure.** `cp .env.example .env` and set `DATABASE_URL` and `SESSION_SECRET`. Never commit `.env`.
3. **Start.** `npm install`, then `npm start`, then open http://localhost:3000 and log in.

## Deploy (Supabase + Render)

1. **Supabase:** create a project, invite the other members, run the four SQL files (step 1 above).
   Copy the connection string (Project Settings → Database → Connection string → *Session pooler*) and put your password in it.
2. **GitHub:** push this repository, invite the other members as collaborators, make it public before submitting.
3. **Render:** New → Web Service (or Blueprint, which reads `render.yaml`) → connect the GitHub repo. Build command `npm install`, start command `npm start`.
   Add environment variables `DATABASE_URL` (the Supabase string), `SESSION_SECRET` (a long random text) and `NODE_ENV=production`.
4. Open the Render URL and log in with a demo account. Put that URL in the report.

On Render's free plan the service sleeps after inactivity, so the first request can take about a minute. Open it before the presentation.

## Repository structure

```text
ddl/        schema.sql: 14 CREATE TABLE statements (keys, constraints, defaults)
dml/        data.sql (sample data), seed_users.sql (groups + demo users), update_data.sql, delete_data.sql
plsql/      plsql_blocks.sql (functions, procedures, triggers), test_plsql.sql
queries/    Q1-Q15 .sql files and the screenshots of their results
erd/        ER diagrams (Chen + full crow's foot) and the relational model
public/     browser front end: login, dashboard (index.html), Manage data screens (manage.html)
server.js   Express API: login sessions, role checks, insert/update/delete, reports, PL/pgSQL calls
tables.js   which tables/columns each user group may read and write
db.js       PostgreSQL connection
report/     REPORT.md (the final report) and its assets
archive/    superseded drafts (old design, old insert script, MySQL variant), kept for reference
```

## Screens

* **Dashboard** (`/index.html`, admin and manager): KPIs, daily production, capacity by type, maintenance cost, and a browsable view of every table.
* **Manage data** (`/manage.html`): one screen per table with search, sort, **Add**, **Edit** and **Delete**; foreign keys are drop-downs.
* **Reports**: runs Q1-Q15 live. **Billing actions**: create invoice, mark paid, CO₂ avoided, overdue invoices (all call PL/pgSQL).

## Working together

See [CONTRIBUTING.md](CONTRIBUTING.md): work on a branch, open a pull request, one teammate reviews, then merge into `main`.

## Troubleshooting

* `function crypt(...) does not exist`: run `CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA public;` once, then re-run `plsql/plsql_blocks.sql` and `dml/seed_users.sql`.
* Login page says "Database error": check `DATABASE_URL` and that the four SQL files were run in order.
* Login works but the cookie is lost on Render: set `SESSION_SECRET` in the Render environment (without it a random secret is made at every restart).
