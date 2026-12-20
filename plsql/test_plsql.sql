-- =====================================================================
-- Test script for every PL/pgSQL block. Everything runs inside a transaction that is
-- rolled back at the end, so the sample data stays untouched.
-- Run the statements one by one in the Supabase SQL editor (or psql) and screenshot the
-- result of each for the report.  Expected results are in the comments.
-- Needs: schema.sql, data.sql, plsql_blocks.sql, seed_users.sql
-- =====================================================================
BEGIN;

-- 1. authenticate_user: correct password -> 1 row (admin), wrong password -> 0 rows
SELECT * FROM authenticate_user('admin', 'Admin#2026');
SELECT * FROM authenticate_user('admin', 'wrong-password');

-- 2. calc_invoice_amount: contract 1 costs 0.0950 per kWh -> 1000 kWh = 95.00
SELECT calc_invoice_amount(1, 1000) AS amount;

-- 3. create_invoice: contract 2 (0.1300) with 1000 kWh -> new invoice with amount 130.00
CALL create_invoice(2, 1000, 30, NULL);
SELECT * FROM invoice ORDER BY invoice_id DESC LIMIT 1;

-- 6. get_overdue_invoices: unpaid invoices past their due date.
--    Invoice 2 is unpaid in the sample data, so it is listed (about 20 days overdue on 20 Dec 2026).
--    Run this BEFORE step 4, which pays invoice 2.
SELECT * FROM get_overdue_invoices();

-- 4. mark_invoice_paid: invoice 2 is unpaid in the sample data -> gets today's paid_date
CALL mark_invoice_paid(2);
SELECT invoice_id, due_date, paid_date FROM invoice WHERE invoice_id = 2;
-- calling it again must fail:  ERROR: Invoice 2 was already paid on ...
-- CALL mark_invoice_paid(2);

-- 5. plant_co2_saved_tonnes: plant 1 (Solar, 450 kg/MWh) for the logged period
SELECT plant_co2_saved_tonnes(1, '2026-11-15', '2026-12-14') AS co2_tonnes;

-- 7. trigger invoice_before_write
--    a) amount left out -> trigger fills it: 2000 kWh x 0.0950 = 190.00
INSERT INTO invoice (contract_id, due_date, kwh_billed) VALUES (1, CURRENT_DATE + 30, 2000);
SELECT invoice_id, kwh_billed, amount FROM invoice ORDER BY invoice_id DESC LIMIT 1;
--    b) due date before issue date -> rejected (uncomment to test; it aborts the transaction):
-- INSERT INTO invoice (contract_id, issue_date, due_date, kwh_billed) VALUES (1, CURRENT_DATE, CURRENT_DATE - 1, 10);

-- 8. trigger maintenance_sync_unit
--    a) open job on unit 1 -> unit becomes under_maintenance
INSERT INTO maintenance (unit_id, start_date, maint_type, cost) VALUES (1, CURRENT_DATE, 'corrective', 100);
SELECT unit_id, status FROM generation_unit WHERE unit_id = 1;
--    b) close the job -> unit is operational again
UPDATE maintenance SET end_date = CURRENT_DATE WHERE unit_id = 1 AND end_date IS NULL;
SELECT unit_id, status FROM generation_unit WHERE unit_id = 1;

-- 9. trigger employee_salary_audit: raise Ali Demir's salary, the change appears in audit_log
UPDATE employee SET salary = salary + 100 WHERE employee_id = 5;
SELECT * FROM audit_log ORDER BY log_id DESC LIMIT 1;   -- salary=3200.00 -> salary=3300.00

ROLLBACK;
