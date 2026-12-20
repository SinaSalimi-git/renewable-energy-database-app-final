-- =====================================================================
-- Renewable Energy Management System  (CMPE344 term project)
-- DDL for PostgreSQL / Supabase.  Safe to re-run: it drops and recreates everything.
-- 14 tables:
--   11 domain tables  : energy_type, power_plant, generation_unit, employee,
--                       production_log, weather_log, maintenance, performs,
--                       customer, contract, invoice
--   3 system tables   : user_group, app_user (login + roles), audit_log
-- Run order: ddl/schema.sql -> dml/data.sql -> plsql/plsql_blocks.sql -> dml/seed_users.sql
-- =====================================================================

-- pgcrypto gives crypt()/gen_salt() for password hashing (already available on Supabase)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

DROP TABLE IF EXISTS audit_log, app_user, user_group, invoice, contract, customer,
                     performs, maintenance, weather_log, production_log,
                     generation_unit, employee, power_plant, energy_type CASCADE;

-- ---------------------------------------------------------------------
-- DOMAIN TABLES
-- ---------------------------------------------------------------------
CREATE TABLE energy_type (
    type_id              SERIAL PRIMARY KEY,
    type_name            VARCHAR(30) NOT NULL UNIQUE,
    co2_saved_kg_per_mwh DECIMAL(8,2) DEFAULT 0
);

CREATE TABLE customer (
    customer_id   SERIAL PRIMARY KEY,
    customer_name VARCHAR(80) NOT NULL,
    customer_type VARCHAR(20) DEFAULT 'residential',
    email         VARCHAR(100) UNIQUE,
    city          VARCHAR(50)
);

CREATE TABLE power_plant (
    plant_id        SERIAL PRIMARY KEY,
    plant_name      VARCHAR(80) NOT NULL,
    capacity_mw     DECIMAL(8,2) NOT NULL CHECK (capacity_mw > 0),
    commission_date DATE,
    status          VARCHAR(20) DEFAULT 'active',
    city            VARCHAR(50),
    region          VARCHAR(50),
    type_id         INT NOT NULL,
    FOREIGN KEY (type_id) REFERENCES energy_type(type_id)
);

CREATE TABLE employee (
    employee_id   SERIAL PRIMARY KEY,
    first_name    VARCHAR(40) NOT NULL,
    last_name     VARCHAR(40) NOT NULL,
    position      VARCHAR(30),
    hire_date     DATE DEFAULT CURRENT_DATE,
    salary        DECIMAL(10,2) CHECK (salary > 0),
    plant_id      INT NOT NULL,
    supervisor_id INT,
    FOREIGN KEY (plant_id) REFERENCES power_plant(plant_id),
    FOREIGN KEY (supervisor_id) REFERENCES employee(employee_id)
);

CREATE TABLE production_log (
    plant_id        INT NOT NULL,
    log_date        DATE NOT NULL,
    kwh_produced    DECIMAL(12,2) NOT NULL CHECK (kwh_produced >= 0),
    operating_hours DECIMAL(4,2) CHECK (operating_hours BETWEEN 0 AND 24),
    PRIMARY KEY (plant_id, log_date),
    FOREIGN KEY (plant_id) REFERENCES power_plant(plant_id) ON DELETE CASCADE
);

CREATE TABLE weather_log (
    plant_id         INT NOT NULL,
    record_date      DATE NOT NULL,
    wind_speed_ms    DECIMAL(5,2),
    solar_irradiance DECIMAL(7,2),
    avg_temp_c       DECIMAL(4,1),
    PRIMARY KEY (plant_id, record_date),
    FOREIGN KEY (plant_id) REFERENCES power_plant(plant_id) ON DELETE CASCADE
);

CREATE TABLE generation_unit (
    unit_id      SERIAL PRIMARY KEY,
    plant_id     INT NOT NULL,
    serial_no    VARCHAR(30) NOT NULL UNIQUE,
    unit_type    VARCHAR(20),
    rated_kw     DECIMAL(8,2) NOT NULL CHECK (rated_kw > 0),
    install_date DATE,
    status       VARCHAR(20) DEFAULT 'operational',
    FOREIGN KEY (plant_id) REFERENCES power_plant(plant_id)
);

CREATE TABLE contract (
    contract_id   SERIAL PRIMARY KEY,
    customer_id   INT NOT NULL,
    plant_id      INT NOT NULL,
    start_date    DATE NOT NULL,
    end_date      DATE,
    price_per_kwh DECIMAL(6,4) NOT NULL CHECK (price_per_kwh > 0),
    FOREIGN KEY (customer_id) REFERENCES customer(customer_id),
    FOREIGN KEY (plant_id) REFERENCES power_plant(plant_id)
);

CREATE TABLE maintenance (
    maintenance_id SERIAL PRIMARY KEY,
    unit_id        INT NOT NULL,
    maint_type     VARCHAR(20),
    start_date     DATE NOT NULL,
    end_date       DATE,
    cost           DECIMAL(10,2) DEFAULT 0 CHECK (cost >= 0),
    FOREIGN KEY (unit_id) REFERENCES generation_unit(unit_id)
);

CREATE TABLE performs (
    employee_id    INT NOT NULL,
    maintenance_id INT NOT NULL,
    hours_worked   DECIMAL(5,2) CHECK (hours_worked > 0),
    PRIMARY KEY (employee_id, maintenance_id),
    FOREIGN KEY (employee_id) REFERENCES employee(employee_id),
    FOREIGN KEY (maintenance_id) REFERENCES maintenance(maintenance_id)
);

CREATE TABLE invoice (
    invoice_id  SERIAL PRIMARY KEY,
    contract_id INT NOT NULL,
    issue_date  DATE NOT NULL DEFAULT CURRENT_DATE,
    due_date    DATE NOT NULL,
    paid_date   DATE,
    kwh_billed  DECIMAL(12,2) NOT NULL CHECK (kwh_billed >= 0),
    amount      DECIMAL(12,2) NOT NULL CHECK (amount >= 0),
    FOREIGN KEY (contract_id) REFERENCES contract(contract_id)
);

-- ---------------------------------------------------------------------
-- SYSTEM TABLES: authentication, user groups (roles) and audit trail
-- ---------------------------------------------------------------------

-- User groups: each group has a specific role in the system (see README, "Roles").
CREATE TABLE user_group (
    group_id    SERIAL PRIMARY KEY,
    group_name  VARCHAR(20) NOT NULL UNIQUE
                CHECK (group_name IN ('admin', 'manager', 'engineer', 'technician', 'customer')),
    description VARCHAR(200)
);

-- Users that can log in. A staff user is linked to an employee, a customer user to a customer.
CREATE TABLE app_user (
    user_id       SERIAL PRIMARY KEY,
    username      VARCHAR(40)  NOT NULL UNIQUE,
    password_hash TEXT         NOT NULL,                       -- bcrypt hash made by crypt(), never plain text
    group_id      INT          NOT NULL,
    employee_id   INT UNIQUE,
    customer_id   INT UNIQUE,
    is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
    last_login    TIMESTAMP,
    FOREIGN KEY (group_id)    REFERENCES user_group(group_id),
    FOREIGN KEY (employee_id) REFERENCES employee(employee_id) ON DELETE SET NULL,
    FOREIGN KEY (customer_id) REFERENCES customer(customer_id) ON DELETE SET NULL,
    CHECK (employee_id IS NULL OR customer_id IS NULL)         -- a user is staff OR customer, not both
);

-- Filled by triggers (see plsql/plsql_blocks.sql)
CREATE TABLE audit_log (
    log_id     SERIAL PRIMARY KEY,
    table_name VARCHAR(40) NOT NULL,
    record_id  INT         NOT NULL,
    action     VARCHAR(10) NOT NULL,
    old_value  TEXT,
    new_value  TEXT,
    changed_at TIMESTAMP   NOT NULL DEFAULT CURRENT_TIMESTAMP,
    changed_by TEXT        NOT NULL DEFAULT CURRENT_USER
);
