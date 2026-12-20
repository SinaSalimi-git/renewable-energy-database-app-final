# PL/pgSQL blocks

PostgreSQL's procedural language (the equivalent of Oracle PL/SQL). `plsql_blocks.sql` holds all of them and can be re-run.

| # | Type | Name | What it does | Used by the web app |
| --- | --- | --- | --- | --- |
| 1 | Function | `authenticate_user(username, password)` | Checks the bcrypt password, returns the user and group, records `last_login` | Login screen |
| 2 | Function | `calc_invoice_amount(contract_id, kwh)` | kWh × contract price | Called by 3 and 7 |
| 3 | Procedure | `create_invoice(contract_id, kwh, due_days, INOUT invoice_id)` | Refuses unknown/expired contracts, inserts the invoice | Billing actions |
| 4 | Procedure | `mark_invoice_paid(invoice_id, paid_date)` | Refuses unknown or already-paid invoices | Billing actions |
| 5 | Function | `plant_co2_saved_tonnes(plant_id, from, to)` | CO₂ avoided by a plant in a period | Billing actions |
| 6 | Function | `get_overdue_invoices()` | Table function: unpaid invoices past their due date | Billing actions |
| 7 | Trigger | `invoice_before_write` | Fills a missing amount, rejects due/paid dates before the issue date | Invoices screen |
| 8 | Trigger | `maintenance_sync_unit` | Open job → unit `under_maintenance`; finished job → `operational` | Maintenance screen |
| 9 | Trigger | `employee_salary_audit` | Writes every salary change into `audit_log` | Employees screen → Audit log |

`test_plsql.sql` runs every block inside a transaction that is rolled back, with the expected result of each step in comments.
