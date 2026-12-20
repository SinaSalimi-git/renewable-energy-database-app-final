-- =====================================================================
-- PL/pgSQL blocks (PostgreSQL's version of PL/SQL)
-- Run AFTER ddl/schema.sql and dml/data.sql.  Safe to re-run (CREATE OR REPLACE).
--
--  1. FUNCTION  authenticate_user       login check against app_user + user_group
--  2. FUNCTION  calc_invoice_amount     kWh x contract price
--  3. PROCEDURE create_invoice          business rule + insert of a new invoice
--  4. PROCEDURE mark_invoice_paid       payment with validation
--  5. FUNCTION  plant_co2_saved_tonnes  CO2 avoided by a plant in a date range
--  6. FUNCTION  get_overdue_invoices    table function used by management
--  7. TRIGGER   invoice_before_write    fills amount, validates dates
--  8. TRIGGER   maintenance_sync_unit   keeps generation_unit.status in step with maintenance
--  9. TRIGGER   employee_salary_audit   writes salary changes to audit_log
-- =====================================================================


-- 1. FUNCTION: authenticate_user ---------------------------------------
-- Returns one row (the user + group name) when username and password match, else no row.
-- The password is checked with crypt(): hashing the typed password with the stored salt.
CREATE OR REPLACE FUNCTION authenticate_user(p_username TEXT, p_password TEXT)
RETURNS TABLE (user_id INT, username VARCHAR, group_name VARCHAR, employee_id INT, customer_id INT)
LANGUAGE plpgsql AS $$
BEGIN
    RETURN QUERY
    SELECT u.user_id, u.username, g.group_name, u.employee_id, u.customer_id
    FROM app_user u
    JOIN user_group g ON g.group_id = u.group_id
    WHERE u.username = p_username
      AND u.is_active
      AND u.password_hash = crypt(p_password, u.password_hash);

    IF FOUND THEN                                   -- FOUND is true when RETURN QUERY returned a row
        UPDATE app_user SET last_login = CURRENT_TIMESTAMP
        WHERE app_user.username = p_username;
    END IF;
END;
$$;


-- 2. FUNCTION: calc_invoice_amount -------------------------------------
-- amount = kWh billed x price_per_kwh of the contract, rounded to 2 decimals.
CREATE OR REPLACE FUNCTION calc_invoice_amount(p_contract_id INT, p_kwh NUMERIC)
RETURNS NUMERIC
LANGUAGE plpgsql STABLE AS $$
DECLARE
    v_price NUMERIC;
BEGIN
    SELECT price_per_kwh INTO v_price FROM contract WHERE contract_id = p_contract_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Contract % does not exist', p_contract_id;
    END IF;
    RETURN ROUND(p_kwh * v_price, 2);
END;
$$;


-- 3. PROCEDURE: create_invoice -----------------------------------------
-- Creates an invoice dated today. Refuses expired contracts. Returns the new id (INOUT).
CREATE OR REPLACE PROCEDURE create_invoice(
    p_contract_id INT, p_kwh NUMERIC, p_due_days INT DEFAULT 30, INOUT p_invoice_id INT DEFAULT NULL)
LANGUAGE plpgsql AS $$
DECLARE
    v_end DATE;
BEGIN
    SELECT end_date INTO v_end FROM contract WHERE contract_id = p_contract_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Contract % does not exist', p_contract_id;
    END IF;
    IF v_end IS NOT NULL AND v_end < CURRENT_DATE THEN
        RAISE EXCEPTION 'Contract % ended on %, cannot invoice it', p_contract_id, v_end;
    END IF;

    INSERT INTO invoice (contract_id, issue_date, due_date, kwh_billed, amount)
    VALUES (p_contract_id, CURRENT_DATE, CURRENT_DATE + p_due_days, p_kwh,
            calc_invoice_amount(p_contract_id, p_kwh))
    RETURNING invoice_id INTO p_invoice_id;

    RAISE NOTICE 'Invoice % created', p_invoice_id;
END;
$$;


-- 4. PROCEDURE: mark_invoice_paid --------------------------------------
CREATE OR REPLACE PROCEDURE mark_invoice_paid(p_invoice_id INT, p_paid_date DATE DEFAULT CURRENT_DATE)
LANGUAGE plpgsql AS $$
DECLARE
    v_paid DATE;
BEGIN
    SELECT paid_date INTO v_paid FROM invoice WHERE invoice_id = p_invoice_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Invoice % does not exist', p_invoice_id;
    END IF;
    IF v_paid IS NOT NULL THEN
        RAISE EXCEPTION 'Invoice % was already paid on %', p_invoice_id, v_paid;
    END IF;

    UPDATE invoice SET paid_date = p_paid_date WHERE invoice_id = p_invoice_id;
END;
$$;


-- 5. FUNCTION: plant_co2_saved_tonnes ----------------------------------
-- CO2 avoided (tonnes) = MWh produced x kg-per-MWh of the plant's energy type / 1000.
CREATE OR REPLACE FUNCTION plant_co2_saved_tonnes(p_plant_id INT, p_from DATE, p_to DATE)
RETURNS NUMERIC
LANGUAGE plpgsql STABLE AS $$
DECLARE
    v_factor NUMERIC;
    v_kwh    NUMERIC;
BEGIN
    SELECT t.co2_saved_kg_per_mwh INTO v_factor
    FROM power_plant p JOIN energy_type t ON t.type_id = p.type_id
    WHERE p.plant_id = p_plant_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Plant % does not exist', p_plant_id;
    END IF;

    SELECT COALESCE(SUM(kwh_produced), 0) INTO v_kwh
    FROM production_log
    WHERE plant_id = p_plant_id AND log_date BETWEEN p_from AND p_to;

    RETURN ROUND(v_kwh / 1000 * v_factor / 1000, 2);
END;
$$;


-- 6. FUNCTION: get_overdue_invoices ------------------------------------
-- Unpaid invoices whose due date has passed, with the customer and days overdue.
CREATE OR REPLACE FUNCTION get_overdue_invoices()
RETURNS TABLE (invoice_id INT, customer_name VARCHAR, due_date DATE, amount NUMERIC, days_overdue INT)
LANGUAGE plpgsql STABLE AS $$
BEGIN
    RETURN QUERY
    SELECT i.invoice_id, c.customer_name, i.due_date, i.amount, (CURRENT_DATE - i.due_date)
    FROM invoice i
    JOIN contract ct ON ct.contract_id = i.contract_id
    JOIN customer c  ON c.customer_id  = ct.customer_id
    WHERE i.paid_date IS NULL AND i.due_date < CURRENT_DATE
    ORDER BY i.due_date;
END;
$$;


-- 7. TRIGGER: invoice_before_write -------------------------------------
-- Before every INSERT/UPDATE on invoice: fill a missing amount and reject impossible dates.
CREATE OR REPLACE FUNCTION trg_invoice_before() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.amount IS NULL THEN
        NEW.amount := calc_invoice_amount(NEW.contract_id, NEW.kwh_billed);
    END IF;
    IF NEW.due_date < NEW.issue_date THEN
        RAISE EXCEPTION 'due_date (%) cannot be before issue_date (%)', NEW.due_date, NEW.issue_date;
    END IF;
    IF NEW.paid_date IS NOT NULL AND NEW.paid_date < NEW.issue_date THEN
        RAISE EXCEPTION 'paid_date (%) cannot be before issue_date (%)', NEW.paid_date, NEW.issue_date;
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS invoice_before_write ON invoice;
CREATE TRIGGER invoice_before_write
    BEFORE INSERT OR UPDATE ON invoice
    FOR EACH ROW EXECUTE FUNCTION trg_invoice_before();


-- 8. TRIGGER: maintenance_sync_unit ------------------------------------
-- An unfinished job (end_date NULL) puts the unit "under_maintenance".
-- Finishing it returns the unit to "operational" (also a faulty unit after a corrective job).
CREATE OR REPLACE FUNCTION trg_maintenance_sync_unit() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.end_date IS NULL THEN
        UPDATE generation_unit SET status = 'under_maintenance' WHERE unit_id = NEW.unit_id;
    ELSE
        UPDATE generation_unit SET status = 'operational'
        WHERE unit_id = NEW.unit_id
          AND (status = 'under_maintenance' OR (NEW.maint_type = 'corrective' AND status = 'faulty'));
    END IF;
    RETURN NULL;                                    -- AFTER trigger: return value is ignored
END;
$$;

DROP TRIGGER IF EXISTS maintenance_sync_unit ON maintenance;
CREATE TRIGGER maintenance_sync_unit
    AFTER INSERT OR UPDATE OF end_date ON maintenance
    FOR EACH ROW EXECUTE FUNCTION trg_maintenance_sync_unit();


-- 9. TRIGGER: employee_salary_audit ------------------------------------
CREATE OR REPLACE FUNCTION trg_employee_salary_audit() RETURNS TRIGGER
LANGUAGE plpgsql AS $$
BEGIN
    IF NEW.salary IS DISTINCT FROM OLD.salary THEN
        INSERT INTO audit_log (table_name, record_id, action, old_value, new_value)
        VALUES ('employee', NEW.employee_id, 'UPDATE', 'salary=' || OLD.salary, 'salary=' || NEW.salary);
    END IF;
    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS employee_salary_audit ON employee;
CREATE TRIGGER employee_salary_audit
    AFTER UPDATE OF salary ON employee
    FOR EACH ROW EXECUTE FUNCTION trg_employee_salary_audit();
