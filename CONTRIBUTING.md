# How we work

1. **Never commit straight to `main`.** Create a branch from the latest `main`.
2. **Branch names:** `feature/ddl`, `feature/dml-data`, `feature/queries-1-to-8`, `fix/invoice-constraint`.
3. **Commit small and often,** with a clear message: `Add invoice table with paid_status check`.
4. **Open a pull request** when the work is ready. One other member reviews it, then merges.
5. **Pull before you start:** `git checkout main && git pull`.
6. **Keep each script runnable on its own.** Before pushing SQL, run it in Supabase and check there are no errors.

## Never commit secrets

The Supabase database password and connection strings must stay out of this repository. Share them privately with teammates. Files named `.env` are ignored by git.

## Where things go

| What | Folder |
| --- | --- |
| ER diagram and relational model | `erd/` |
| Table definitions | `ddl/` |
| Functions, procedures, triggers | `plsql/` |
| Web app (front end / server) | `public/`, `server.js`, `tables.js` |
| Insert, update, delete scripts | `dml/` |
| Queries | `queries/` |
| Report and screenshots | `report/` |
