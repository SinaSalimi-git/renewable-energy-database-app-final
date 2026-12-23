# Renewable Energy Management System

**CMPE344 Database Management Systems and Programming II, Term Project**
Cyprus International University · Instructor: Prof. Dr. Melike Şah Direkoğlu · Report date: 20 December 2026

> **TODO** lines mark what only the team can fill in. Remove them before submitting.

---

## 1. Introduction

### 1.1 The system

The Renewable Energy Management System stores everything a company that operates solar, wind and hydro plants needs to keep track of:
the plants and their generation units, the daily energy production and weather at each plant, the staff and who does which maintenance job,
and the commercial side: customers, supply contracts and invoices. It also contains a login system with user groups, so that every person
only sees and changes the data that belongs to their role.

The database is PostgreSQL, hosted on Supabase. The web application (Node.js + Express + plain HTML/JavaScript) is deployed on Render.

### 1.2 Assumptions

- One plant has exactly one energy type (solar, wind or hydro); a plant has many generation units.
- Production and weather are recorded once per plant per day, so (plant, date) is their primary key and they are deleted together with their plant.
- A customer signs a contract for one plant at a price per kWh; a contract has many invoices. An empty contract end date means the contract is open-ended.
- A maintenance job is done on one generation unit by one or more employees (table `performs`, with the hours each one worked). A job without an end date is still in progress.
- An employee can have a supervisor, who is another employee.
- A login belongs either to an employee (staff) or to a customer, never to both. Passwords are stored only as bcrypt hashes.
- Money is in euros; energy in kWh (production) and MWh (reports); sample data covers 15 Nov to 14 Dec 2026.

### 1.3 Project members

| Student no. | Name        |
| ----------- | ----------- |
| _TODO_      | Sina Salimi |
| _TODO_      | _TODO_      |
| _TODO_      | _TODO_      |
| _TODO_      | _TODO_      |

---

## 2. Database

### 2.1 ER diagram

Chen notation (business entities):

![Chen ER diagram](../erd/erd_chen.jpeg)

All 14 tables, including the login tables `user_group`, `app_user` and the `audit_log`:

![Full ER diagram](../erd/erd_full.png)

The primary keys, foreign keys, constraints and default values of every table are listed in [`erd/relational_model.md`](../erd/relational_model.md).

### 2.2 Data Definition Language (DDL)

```sql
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
```

### 2.3 Data Manipulation Language (DML)

**Insert** (`dml/data.sql`; the 180 weather and 180 production rows are shortened here, the full file is in the repository):

```sql
-- Sample data for the Renewable Energy Management System.
-- Only plain INSERT ... VALUES is used. Tables are filled parent -> child so every FK already exists.
-- IDs are SERIAL, so they are not written: rows get id 1, 2, 3 ... in the order below.
-- energy_type: 1 = Solar, 2 = Wind, 3 = Hydro

INSERT INTO energy_type (type_name, co2_saved_kg_per_mwh) VALUES
('Solar', 450.00), ('Wind', 470.00), ('Hydro', 480.00);

INSERT INTO power_plant (plant_name, capacity_mw, commission_date, status, city, region, type_id) VALUES
('Sunfield Alpha',   25.00, '2019-04-10', 'active',            'Nicosia',   'Central', 1),
('Sunfield Beta',    12.50, '2022-06-01', 'active',            'Larnaca',   'South',   1),
('Windridge North',  40.00, '2018-09-15', 'active',            'Kyrenia',   'North',   2),
('Windridge East',   30.00, '2021-03-20', 'under_maintenance', 'Famagusta', 'East',    2),
('Bluewater Dam',    55.00, '2015-11-01', 'active',            'Limassol',  'South',   3),
('Coastal Breeze',   18.00, '2023-08-05', 'active',            'Paphos',    'West',    2);

-- Daily weather for each plant, 15 Nov - 14 Dec 2026 (30 days x 6 plants = 180 rows).
-- wind in m/s, solar irradiance in kWh/m2 per day, temperature in C.
INSERT INTO weather_log (plant_id, record_date, wind_speed_ms, solar_irradiance, avg_temp_c) VALUES
(1, '2026-11-15', 13.20, 5.60, 12.2),
(1, '2026-11-16',  6.50, 4.00, 13.5),
(1, '2026-11-17', 11.80, 2.40, 14.8),
... (180 rows in total, see dml/data.sql)

-- Daily production for the same days (180 rows).
-- Windy days give more kWh for wind plants, sunny days for solar plants.
INSERT INTO production_log (plant_id, log_date, kwh_produced, operating_hours) VALUES
(1, '2026-11-15',  112000.00,  9.50),
(1, '2026-11-16',   80000.00,  9.50),
(1, '2026-11-17',   48000.00,  9.50),
... (180 rows in total, see dml/data.sql)

INSERT INTO generation_unit (plant_id, serial_no, unit_type, rated_kw, install_date, status) VALUES
(1, 'SP-A-001', 'solar_array',  5000, '2019-04-10', 'operational'),
(1, 'SP-A-002', 'solar_array',  5000, '2019-04-10', 'faulty'),
(1, 'INV-A-01', 'inverter',     8000, '2020-02-01', 'operational'),
(2, 'SP-B-001', 'solar_array',  6250, '2022-06-01', 'operational'),
(2, 'SP-B-002', 'solar_array',  6250, '2022-06-01', 'operational'),
(3, 'WT-N-001', 'wind_turbine', 4000, '2018-09-15', 'operational'),
(3, 'WT-N-002', 'wind_turbine', 4000, '2018-09-15', 'faulty'),
(3, 'WT-N-003', 'wind_turbine', 4000, '2019-01-20', 'operational'),
(4, 'WT-E-001', 'wind_turbine', 3000, '2021-03-20', 'faulty'),
(4, 'WT-E-002', 'wind_turbine', 3000, '2021-03-20', 'operational'),
(5, 'HT-D-001', 'hydro_turbine', 27500, '2015-11-01', 'operational'),
(5, 'HT-D-002', 'hydro_turbine', 27500, '2015-11-01', 'operational'),
(6, 'WT-C-001', 'wind_turbine', 3600, '2023-08-05', 'operational'),
(6, 'WT-C-002', 'wind_turbine', 3600, '2023-08-05', 'operational');

-- Managers first (supervisor_id NULL or the director), then technicians.
INSERT INTO employee (first_name, last_name, position, hire_date, salary, plant_id, supervisor_id) VALUES
('Mehmet',  'Kaya',      'Director',   '2014-05-01', 9500, 5, NULL),   -- 1
('Elena',   'Georgiou',  'Manager',    '2016-02-15', 6200, 1, 1),      -- 2
('Andreas', 'Nicolaou',  'Manager',    '2018-07-01', 6000, 3, 1),      -- 3
('Sofia',   'Christou',  'Manager',    '2015-10-10', 6400, 5, 1),      -- 4
('Ali',     'Demir',     'Technician', '2019-03-11', 3200, 1, 2),      -- 5
('Maria',   'Ioannou',   'Technician', '2020-09-01', 3100, 2, 2),      -- 6
('Kerem',   'Yildiz',    'Technician', '2018-11-20', 3400, 3, 3),      -- 7
('Nikos',   'Pappas',    'Technician', '2021-04-05', 3000, 4, 3),      -- 8
('Ayse',    'Ozturk',    'Technician', '2022-01-17', 2950, 6, 3),      -- 9
('Petros',  'Antoniou',  'Technician', '2016-06-30', 3500, 5, 4),      -- 10
('Leyla',   'Arslan',    'Engineer',   '2017-08-14', 4800, 3, 3),      -- 11
('Chris',   'Andreou',   'Engineer',   '2023-02-01', 4500, 1, 2);      -- 12

INSERT INTO maintenance (unit_id, start_date, end_date, maint_type, cost) VALUES
(2,  '2026-10-03', '2026-10-05', 'corrective',  1800),   -- 1
(2,  '2026-11-20', '2026-11-27', 'corrective',  4200),   -- 2
(3,  '2026-09-12', '2026-09-12', 'inspection',   300),   -- 3
(6,  '2026-08-01', '2026-08-02', 'preventive',   950),   -- 4
(7,  '2026-10-18', '2026-10-25', 'corrective',  7600),   -- 5
(7,  '2026-12-01', '2026-12-09', 'corrective',  8100),   -- 6
(9,  '2026-11-28', NULL,         'corrective',  5500),   -- 7 still in progress
(11, '2026-07-07', '2026-07-10', 'preventive',  3000),   -- 8
(12, '2026-09-21', '2026-09-22', 'inspection',   650),   -- 9
(13, '2026-11-02', '2026-11-03', 'preventive',   800),   -- 10
(4,  '2026-10-30', '2026-10-30', 'inspection',   250);   -- 11

INSERT INTO performs (employee_id, maintenance_id, hours_worked) VALUES
(5, 1, 14), (12, 1, 10),
(5, 2, 40), (12, 2, 32), (2, 2, 6),
(5, 3, 4),
(7, 4, 9),
(7, 5, 45), (11, 5, 30),
(7, 6, 52), (11, 6, 41), (3, 6, 8),
(8, 7, 60),
(10, 8, 22), (4, 8, 5),
(10, 9, 7),
(9, 10, 8),
(6, 11, 3);

-- A few rows so the sales tables are not empty (queries 9-15 are Jelissa's).
INSERT INTO customer (customer_name, customer_type, email, city) VALUES
('Cyprus Grid Co',     'industrial',  'ops@cygrid.example',    'Nicosia'),
('Hotel Aphrodite',    'commercial',  'billing@aphro.example', 'Paphos'),
('Andreas Michael',    'residential', 'andreas.m@mail.example','Limassol');

INSERT INTO contract (customer_id, plant_id, start_date, end_date, price_per_kwh) VALUES
(1, 5, '2025-01-01', '2027-12-31', 0.0950),
(2, 6, '2026-01-01', NULL,         0.1300),
(3, 2, '2026-03-01', '2027-02-28', 0.1450);

INSERT INTO invoice (contract_id, issue_date, due_date, paid_date, kwh_billed, amount) VALUES
(1, '2026-11-01', '2026-11-30', '2026-11-25', 1200000, 114000.00),
(2, '2026-11-01', '2026-11-30', NULL,           85000,  11050.00),
(3, '2026-11-01', '2026-11-30', '2026-12-04',     420,     60.90);
```

**User groups and demo users** (`dml/seed_users.sql`):

```sql
-- =====================================================================
-- User groups and demo users for the login system.
-- Run after ddl/schema.sql and dml/data.sql.
-- Passwords are stored as bcrypt hashes (pgcrypto crypt/gen_salt), never as plain text.
-- The demo passwords below are for the class demo only: change them for real use.
-- =====================================================================

INSERT INTO user_group (group_name, description) VALUES
('admin',      'Manages the system: full access, including users and the audit log'),
('manager',    'Plant managers: full access to all business data, reports and invoicing'),
('engineer',   'Engineers: maintain units, maintenance jobs, production and weather logs'),
('technician', 'Technicians: record maintenance work, production and weather logs'),
('customer',   'Customers: read-only access to their own contracts and invoices');

INSERT INTO app_user (username, password_hash, group_id, employee_id, customer_id) VALUES
('admin',     crypt('Admin#2026',    gen_salt('bf')), (SELECT group_id FROM user_group WHERE group_name = 'admin'),      NULL, NULL),
('manager1',  crypt('Manager#2026',  gen_salt('bf')), (SELECT group_id FROM user_group WHERE group_name = 'manager'),    2,    NULL),  -- Elena Georgiou
('engineer1', crypt('Engineer#2026', gen_salt('bf')), (SELECT group_id FROM user_group WHERE group_name = 'engineer'),   12,   NULL),  -- Chris Andreou
('tech1',     crypt('Tech#2026',     gen_salt('bf')), (SELECT group_id FROM user_group WHERE group_name = 'technician'), 5,    NULL),  -- Ali Demir
('customer1', crypt('Customer#2026', gen_salt('bf')), (SELECT group_id FROM user_group WHERE group_name = 'customer'),   NULL, 2);    -- Hotel Aphrodite
```

**Update** (`dml/update_data.sql`):

```sql

-- =========================================
-- UPDATE DATA
-- 15 UPDATE queries
-- =========================================

-- 1. Update the CO2 savings value for Solar energy.
UPDATE energy_type
SET co2_saved_kg_per_mwh = 460.00
WHERE type_name = 'Solar';

-- 2. Change the city of Hotel Aphrodite.
UPDATE customer
SET city = 'Limassol'
WHERE customer_id = 2;

-- 3. Increase the capacity of Sunfield Beta.
UPDATE power_plant
SET capacity_mw = 15.00
WHERE plant_id = 2;

-- 4. Change Windridge East's status to active.
UPDATE power_plant
SET status = 'active'
WHERE plant_id = 4;

-- 5. Increase Elena Georgiou's salary.
UPDATE employee
SET salary = 6500.00
WHERE employee_id = 2;

-- 6. Change Ali Demir's position to Senior Technician.
UPDATE employee
SET position = 'Senior Technician'
WHERE employee_id = 5;

-- 7. Correct the production value for Sunfield Alpha.
UPDATE production_log
SET kwh_produced = 115000.00
WHERE plant_id = 1
  AND log_date = '2026-11-15';

-- 8. Update the average temperature for Sunfield Alpha.
UPDATE weather_log
SET avg_temp_c = 14.0
WHERE plant_id = 1
  AND record_date = '2026-11-15';

-- 9. Mark solar unit SP-A-002 as operational.
UPDATE generation_unit
SET status = 'operational'
WHERE serial_no = 'SP-A-002';

-- 10. Update the rated power of wind turbine WT-N-002.
UPDATE generation_unit
SET rated_kw = 4500.00
WHERE serial_no = 'WT-N-002';

-- 11. Increase the price of the contract for Hotel Aphrodite.
UPDATE contract
SET price_per_kwh = 0.1350
WHERE contract_id = 2;

-- 12. Complete maintenance record number 7.
UPDATE maintenance
SET end_date = '2026-12-15',
    cost = 5800.00
WHERE maintenance_id = 7;

-- 13. Correct the hours worked by employee 5 on maintenance 1.
UPDATE performs
SET hours_worked = 16.00
WHERE employee_id = 5
  AND maintenance_id = 1;

-- 14. Mark invoice number 2 as paid.
UPDATE invoice
SET paid_date = '2026-12-10'
WHERE invoice_id = 2;

-- 15. Update the operating hours of Coastal Breeze.
UPDATE production_log
SET operating_hours = 21.00
WHERE plant_id = 6
  AND log_date = '2026-11-15';
```

**Delete** (`dml/delete_data.sql`):

```sql

-- =========================================
-- DELETE DATA
-- 7 DELETE queries
-- =========================================

-- 1. Remove employee 6's assignment to maintenance 11.
DELETE FROM performs
WHERE employee_id = 6
  AND maintenance_id = 11;

-- 2. Delete completed maintenance record number 11.
DELETE FROM maintenance
WHERE maintenance_id = 11;

-- 3. Delete invoice number 3.
DELETE FROM invoice
WHERE invoice_id = 3;

-- 4. Delete contract number 3.
DELETE FROM contract
WHERE contract_id = 3;

-- 5. Delete customer number 3.
DELETE FROM customer
WHERE customer_id = 3;

-- 6. Delete one weather record for Sunfield Alpha.
DELETE FROM weather_log
WHERE plant_id = 1
  AND record_date = '2026-11-15';

-- 7. Delete one production record for Sunfield Alpha.
DELETE FROM production_log
WHERE plant_id = 1
  AND log_date = '2026-11-15';
```

### 2.4 SQL queries and results

### Q1. Monthly production per plant: total and average daily kWh, highest first in each month.

```sql
-- Q1. Monthly production per plant: total and average daily kWh, highest first in each month.
-- Uses: JOIN, SUM, AVG, ROUND, TO_CHAR (date), GROUP BY on two columns, ORDER BY
SELECT p.plant_name,
       TO_CHAR(l.log_date, 'YYYY-MM')   AS month,          -- date -> 'YYYY-MM', so all days of a month look the same
       COUNT(*)                         AS days_logged,    -- how many days are in the group
       SUM(l.kwh_produced)              AS total_kwh,      -- total energy for the month
       ROUND(AVG(l.kwh_produced), 2)    AS avg_daily_kwh   -- average per day, rounded to 2 decimals
FROM power_plant p
JOIN production_log l ON l.plant_id = p.plant_id          -- production_log has only plant_id, JOIN gives the plant name
GROUP BY p.plant_name, TO_CHAR(l.log_date, 'YYYY-MM')     -- one group = one plant in one month (6 plants x 2 months = 12 rows)
ORDER BY month, total_kwh DESC;                           -- by month, then the biggest producer first
```

Result:

![Q1 result](../queries/Q1.png)

### Q2. Plants that produce more per day than the average of all plants.

```sql
-- Q2. Plants that produce more per day than the average of all plants.
-- Uses: JOIN, AVG, ROUND, subquery inside HAVING
SELECT p.plant_name,
       p.capacity_mw,
       ROUND(AVG(l.kwh_produced), 2) AS avg_daily_kwh      -- average per day for this plant
FROM power_plant p
JOIN production_log l ON l.plant_id = p.plant_id           -- connect each production row to its plant
GROUP BY p.plant_name, p.capacity_mw                       -- one group = one plant
HAVING AVG(l.kwh_produced) >                                -- HAVING filters groups (WHERE can't use AVG)
       (SELECT AVG(kwh_produced) FROM production_log)      -- subquery: one number, the average of ALL plants
ORDER BY avg_daily_kwh DESC;                               -- best plant first
```

Result:

![Q2 result](../queries/Q2.png)

### Q3. Wind plants: average production on windy days (>= 8 m/s) compared with calm days.

```sql
-- Q3. Wind plants: average production on windy days (>= 8 m/s) compared with calm days.
-- Uses: JOIN of 4 tables (production and weather matched on plant AND date), CASE, WHERE, COUNT, AVG
SELECT p.plant_name,
       CASE WHEN w.wind_speed_ms >= 8 THEN 'Windy (>= 8 m/s)'   -- CASE = IF-THEN-ELSE:
            ELSE 'Calm (< 8 m/s)' END        AS wind_condition, -- every day gets a label
       COUNT(*)                              AS days,           -- how many days with this label
       ROUND(AVG(w.wind_speed_ms), 2)        AS avg_wind_ms,    -- average wind on those days
       ROUND(AVG(l.kwh_produced), 2)         AS avg_daily_kwh   -- average production on those days
FROM power_plant p
JOIN energy_type t    ON t.type_id = p.type_id                  -- to know the plant type
JOIN production_log l ON l.plant_id = p.plant_id                -- production of the plant
JOIN weather_log w    ON w.plant_id = l.plant_id                -- weather of the SAME plant
                     AND w.record_date = l.log_date             -- on the SAME day (two conditions)
WHERE t.type_name = 'Wind'                                      -- only wind plants
GROUP BY p.plant_name,                                          -- one group = one plant + one label
         CASE WHEN w.wind_speed_ms >= 8 THEN 'Windy (>= 8 m/s)'
              ELSE 'Calm (< 8 m/s)' END
ORDER BY p.plant_name, wind_condition DESC;                     -- Windy first, then Calm
```

Result:

![Q3 result](../queries/Q3.png)

### Q4. CO2 emissions avoided by each energy type (in tonnes), formatted for a report.

```sql
-- Q4. CO2 emissions avoided by each energy type (in tonnes), formatted for a report.
-- Uses: JOIN of 3 tables, SUM, arithmetic, COUNT DISTINCT, TO_CHAR (number format)
SELECT t.type_name,
       COUNT(DISTINCT p.plant_id)                              AS plants,           -- each plant counted once (not once per day)
       TO_CHAR(SUM(l.kwh_produced) / 1000,                                          -- kWh / 1000 = MWh
               'FM999,999,990.00')                             AS total_mwh,        -- format: 18,012.50 (FM removes extra spaces)
       TO_CHAR(SUM(l.kwh_produced) / 1000 * t.co2_saved_kg_per_mwh / 1000,          -- MWh * kg per MWh = kg, / 1000 = tonnes
               'FM999,999,990.00')                             AS co2_saved_tonnes
FROM energy_type t
JOIN power_plant p    ON p.type_id = t.type_id                                      -- plants of each type
JOIN production_log l ON l.plant_id = p.plant_id                                    -- production of those plants
GROUP BY t.type_name, t.co2_saved_kg_per_mwh                                        -- one group = one energy type
ORDER BY SUM(l.kwh_produced) / 1000 * t.co2_saved_kg_per_mwh DESC;                  -- sort by the number, not by the text
```

Result:

![Q4 result](../queries/Q4.png)

### Q5. Generation units whose maintenance cost more than 3000 in total:

```sql
-- Q5. Generation units whose maintenance cost more than 3000 in total:
--     number of jobs, days out of service and total cost. Unfinished jobs count up to today.
-- Uses: JOIN, COUNT, SUM, COALESCE, CURRENT_DATE, date subtraction, GROUP BY + HAVING
SELECT g.serial_no,
       g.unit_type,
       p.plant_name,
       COUNT(m.maintenance_id)                                     AS jobs,                 -- how many repairs
       SUM(COALESCE(m.end_date, CURRENT_DATE) - m.start_date + 1)  AS days_out_of_service,  -- end - start + 1 = days of one job
       SUM(m.cost)                                                 AS total_cost            -- money spent on this unit
FROM generation_unit g
JOIN power_plant p ON p.plant_id = g.plant_id                                               -- plant name of the unit
JOIN maintenance m ON m.unit_id = g.unit_id                                                 -- all repairs of the unit
GROUP BY g.serial_no, g.unit_type, p.plant_name                                             -- one group = one unit
HAVING SUM(m.cost) > 3000                                                                   -- keep only expensive units
ORDER BY total_cost DESC;                                                                   -- most expensive first
-- COALESCE(end_date, CURRENT_DATE): if end_date is NULL (job not finished) use today instead (= NVL in Oracle).
```

Result:

![Q5 result](../queries/Q5.png)

### Q6. Staff list: full name, position, plant, years of service and supervisor.

```sql
-- Q6. Staff list: full name, position, plant, years of service and supervisor.
-- Uses: self join (employee -> employee), LEFT JOIN, CONCAT, || , UPPER, COALESCE, date arithmetic, TRUNC
SELECT CONCAT(e.first_name, ' ', UPPER(e.last_name))          AS employee,          -- 'Ali' + ' ' + 'DEMIR'
       e.position,
       p.plant_name,
       TRUNC((CURRENT_DATE - e.hire_date) / 365.25)           AS years_of_service,  -- days since hire / 365.25, TRUNC = full years
       COALESCE(s.first_name || ' ' || UPPER(s.last_name),                          -- || gives NULL if there is no supervisor
                'No supervisor')                              AS supervisor         -- COALESCE replaces that NULL with text
FROM employee e                                                                     -- e = the employee
JOIN power_plant p   ON p.plant_id = e.plant_id                                     -- plant where he/she works
LEFT JOIN employee s ON s.employee_id = e.supervisor_id                             -- s = the SAME table again = the supervisor
ORDER BY p.plant_name, years_of_service DESC;                                       -- by plant, most experienced first
-- Self join: employee is joined to itself, because the supervisor is also an employee.
-- LEFT JOIN keeps the Director (supervisor_id is NULL); a normal JOIN would drop him.
-- CONCAT skips NULL and would return ' ', so for the supervisor we use || and then COALESCE.
```

Result:

![Q6 result](../queries/Q6.png)

### Q7. Employees who worked more maintenance hours than EVERY employee of 'Sunfield Alpha'.

```sql
-- Q7. Employees who worked more maintenance hours than EVERY employee of 'Sunfield Alpha'.
-- Uses: JOIN, SUM, GROUP BY, HAVING with a multiple-row subquery and the ALL operator
SELECT e.first_name,
       e.last_name,
       p.plant_name,
       SUM(pf.hours_worked) AS total_hours                     -- all hours of this employee
FROM employee e
JOIN performs pf   ON pf.employee_id = e.employee_id           -- maintenance jobs of the employee
JOIN power_plant p ON p.plant_id = e.plant_id                  -- plant where he/she works
GROUP BY e.employee_id, e.first_name, e.last_name, p.plant_name  -- one group = one employee
HAVING SUM(pf.hours_worked) > ALL (                            -- > ALL = more than the biggest value in the list
        SELECT SUM(pf2.hours_worked)                           -- subquery returns a LIST:
        FROM performs pf2                                      -- total hours of each Sunfield Alpha employee
        JOIN employee e2    ON e2.employee_id = pf2.employee_id
        JOIN power_plant p2 ON p2.plant_id = e2.plant_id
        WHERE p2.plant_name = 'Sunfield Alpha'
        GROUP BY e2.employee_id)                               -- here: 58, 42, 6 -> so we need more than 58
ORDER BY total_hours DESC;                                     -- hardest worker first
```

Result:

![Q7 result](../queries/Q7.png)

### Q8. Generation units that have never had any maintenance.

```sql
-- Q8. Generation units that have never had any maintenance.
-- Uses: set operator EXCEPT (MINUS in Oracle), subquery with IN, JOIN, TO_CHAR (date)
SELECT g.serial_no,
       g.unit_type,
       p.plant_name,
       TO_CHAR(g.install_date, 'DD Mon YYYY') AS installed     -- date as text: 10 Apr 2019
FROM generation_unit g
JOIN power_plant p ON p.plant_id = g.plant_id                  -- plant name of the unit
WHERE g.unit_id IN (                                           -- keep units whose id is in this list:
        SELECT unit_id FROM generation_unit                    -- all units (14)
        EXCEPT                                                 -- minus
        SELECT unit_id FROM maintenance)                       -- units that had a repair (9)
ORDER BY p.plant_name, g.serial_no;                            -- = 5 units never repaired
-- EXCEPT returns rows of the first SELECT that are not in the second (Oracle calls it MINUS).
```

Result:

![Q8 result](../queries/Q8.png)

### Q9. Invoice payment status: identify paid, late and overdue invoices.

```sql

-- Q9. Invoice payment status: identify paid, late and overdue invoices.
-- Uses: JOIN of 3 tables, CASE, IS NOT NULL, date comparison,
-- CURRENT_DATE, date subtraction, ORDER BY
--
-- PostgreSQL/MySQL difference:
-- PostgreSQL: subtracting two DATE values returns the number of days.
-- MySQL equivalent: DATEDIFF(date1, date2).

SELECT i.invoice_id,
       c.customer_name,
       p.plant_name,
       i.issue_date,
       i.due_date,
       i.paid_date,
       i.kwh_billed,
       i.amount,

       CASE
           WHEN i.paid_date IS NOT NULL
                AND i.paid_date > i.due_date
               THEN 'Paid late'
           WHEN i.paid_date IS NOT NULL
               THEN 'Paid on time'
           WHEN CURRENT_DATE > i.due_date
               THEN 'Overdue'
           ELSE 'Unpaid - not yet due'
       END AS payment_status,
       -- Identifies the payment status based on the invoice dates.

       CASE
           WHEN i.paid_date IS NULL
                AND CURRENT_DATE > i.due_date
               THEN CURRENT_DATE - i.due_date
           WHEN i.paid_date > i.due_date
               THEN i.paid_date - i.due_date
           ELSE 0
       END AS days_late
       -- Calculates how many days the payment is late.

FROM invoice i
JOIN contract ct ON ct.contract_id = i.contract_id
-- Connects each invoice to its contract.
JOIN customer c ON c.customer_id = ct.customer_id
-- Retrieves the customer associated with the contract.
JOIN power_plant p ON p.plant_id = ct.plant_id
-- Retrieves the power plant associated with the contract.

ORDER BY i.due_date;
-- Displays invoices in due-date order.
```

Result:

![Q9 result](../queries/Q9.png)

### Q10. Identify contracts expiring within the next 90 days.

```sql
-- Q10. Identify contracts expiring within the next 90 days.
-- Uses: INNER JOIN, BETWEEN, INTERVAL, date subtraction and ORDER BY.

SELECT ct.contract_id,
       c.customer_name,
       p.plant_name,
       ct.start_date,
       ct.end_date,
       ct.price_per_kwh,

       (ct.end_date - CURRENT_DATE) AS days_until_expiry
       -- Calculates the number of days remaining until contract expiry.

FROM contract ct

INNER JOIN customer c ON c.customer_id = ct.customer_id
-- Connects each contract to its customer.

INNER JOIN power_plant p ON p.plant_id = ct.plant_id
-- Connects each contract to its associated power plant.

WHERE ct.end_date BETWEEN CURRENT_DATE
                      AND CURRENT_DATE + INTERVAL '90 days'
-- Selects contracts expiring within the next 90 days.

ORDER BY ct.end_date;
-- Displays the nearest expiry dates first.
```

Result:

![Q10 result](../queries/Q10.png)

### Q11. Billing summary by renewable energy type.

```sql
-- Q11. Billing summary by renewable energy type.
-- Uses: INNER JOIN, COUNT, SUM, AVG, ROUND, GROUP BY and ORDER BY.

SELECT t.type_name,

       COUNT(i.invoice_id) AS invoice_count,
       -- Counts the invoices associated with each energy type.

       SUM(i.kwh_billed) AS total_kwh_billed,
       -- Calculates the total electricity billed.

       ROUND(SUM(i.amount), 2) AS total_billed_amount,
       -- Calculates the total invoice amount, rounded to 2 decimals.

       ROUND(AVG(i.amount), 2) AS avg_invoice_amount
       -- Calculates the average invoice amount.

FROM energy_type t

INNER JOIN power_plant p ON p.type_id = t.type_id
-- Connects each energy type to its power plants.

INNER JOIN contract ct ON ct.plant_id = p.plant_id
-- Connects each power plant to its contracts.

INNER JOIN invoice i ON i.contract_id = ct.contract_id
-- Retrieves invoices associated with each contract.

GROUP BY t.type_id, t.type_name
-- Groups invoices according to renewable energy type.

ORDER BY total_billed_amount DESC;
-- Displays the highest billed energy type first.
```

Result:

![Q11 result](../queries/Q11.png)

### Q12. Number of generation units by power plant and status.

```sql
-- Q12. Number of generation units by power plant and status.
-- Uses: LEFT JOIN, COUNT, GROUP BY and ORDER BY.

SELECT p.plant_name,
       g.status,

       COUNT(g.unit_id) AS total_units
       -- Counts the generation units in each group.

FROM power_plant p

LEFT JOIN generation_unit g ON g.plant_id = p.plant_id
-- Connects each power plant to its generation units.
-- LEFT JOIN keeps plants even if they have no generation units.

GROUP BY p.plant_id, p.plant_name, g.status
-- Groups units according to their power plant and operational status.

ORDER BY p.plant_name, g.status;
-- Sorts the results by plant name and status.
```

Result:

![Q12 result](../queries/Q12.png)

### Q13. Customer distribution and contracts by customer type.

```sql
-- Q13. Customer distribution and contracts by customer type.
-- Uses: LEFT JOIN, COUNT, COUNT DISTINCT, GROUP BY and ORDER BY.

SELECT c.customer_type,

       COUNT(DISTINCT c.customer_id) AS total_customers,
       -- Counts each customer only once.

       COUNT(ct.contract_id) AS total_contracts
       -- Counts the contracts belonging to each customer type.

FROM customer c

LEFT JOIN contract ct ON ct.customer_id = c.customer_id
-- Connects customers to their contracts.
-- LEFT JOIN keeps customers even if they have no contracts.

GROUP BY c.customer_type
-- Groups customers according to their customer type.

ORDER BY c.customer_type;
-- Displays customer types alphabetically.
```

Result:

![Q13 result](../queries/Q13.png)

### Q14. Employee salary summary by job position.

```sql
-- Q14. Employee salary summary by job position.
-- Uses: COUNT, AVG, ROUND, MIN, MAX, GROUP BY and ORDER BY.

SELECT position,

       COUNT(*) AS total_employees,
       -- Counts the number of employees in each position.

       ROUND(AVG(salary), 2) AS average_salary,
       -- Calculates the average salary for each position.

       MIN(salary) AS lowest_salary,
       -- Finds the lowest salary in each position.

       MAX(salary) AS highest_salary
       -- Finds the highest salary in each position.

FROM employee

GROUP BY position
-- Groups employees according to their job position.

ORDER BY average_salary DESC;
-- Displays positions from highest to lowest average salary.
```

Result:

![Q14 result](../queries/Q14.png)

### Q15. Average weather conditions by power plant.

```sql
-- Q15. Average weather conditions by power plant.
-- Uses: INNER JOIN, COUNT, AVG, ROUND, GROUP BY and ORDER BY.

SELECT p.plant_name,

       COUNT(w.record_date) AS days_recorded,
       -- Counts the number of weather records for each plant.

       ROUND(AVG(w.wind_speed_ms), 2) AS avg_wind_speed,
       -- Calculates the average wind speed.

       ROUND(AVG(w.solar_irradiance), 2) AS avg_solar_irradiance,
       -- Calculates the average solar irradiance.

       ROUND(AVG(w.avg_temp_c), 2) AS avg_temperature
       -- Calculates the average temperature.

FROM power_plant p

INNER JOIN weather_log w ON w.plant_id = p.plant_id
-- Connects each weather record to its corresponding power plant.

GROUP BY p.plant_id, p.plant_name
-- Groups weather records according to each power plant.

ORDER BY p.plant_name;
-- Displays power plants alphabetically.
```

Result:

![Q15 result](../queries/Q15.png)

### 2.5 PL/pgSQL blocks and results

Five functions/procedures and three triggers (PostgreSQL's PL/SQL). The test script is `plsql/test_plsql.sql`; it runs in a transaction that is rolled back.

```sql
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
```

Test script:

```sql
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
```

**TODO:** run `plsql/test_plsql.sql` in the Supabase SQL editor and paste one screenshot per block here (the expected result of each step is written in its comment):

| Block                              | Screenshot |
| ---------------------------------- | ---------- |
| 1. `authenticate_user`             | _TODO_     |
| 2. `calc_invoice_amount`           | _TODO_     |
| 3. `create_invoice`                | _TODO_     |
| 4. `mark_invoice_paid`             | _TODO_     |
| 5. `plant_co2_saved_tonnes`        | _TODO_     |
| 6. `get_overdue_invoices`          | _TODO_     |
| 7. trigger `invoice_before_write`  | _TODO_     |
| 8. trigger `maintenance_sync_unit` | _TODO_     |
| 9. trigger `employee_salary_audit` | _TODO_     |

---

## 3. Software

### 3.1 Architecture

Browser (`public/`) → `fetch` JSON → Express server (`server.js`) → `pg` → PostgreSQL on Supabase.
The browser never talks to the database directly. The server checks the login cookie and the user group on every request, then runs
parameterised SQL (values are never pasted into SQL text). Which tables and columns each group may read or write is defined in `tables.js`.

### 3.2 Database connection code (`db.js`)

```javascript
// PostgreSQL connection (Supabase, Render, Railway or a local server).
// Set DATABASE_URL in .env (local) or in the host's environment variables (cloud).
const { Pool, types } = require("pg");

// Return values in the same shape the front end expects:
types.setTypeParser(1082, (v) => v); // DATE    -> 'YYYY-MM-DD' string
types.setTypeParser(1700, (v) => (v === null ? null : parseFloat(v))); // NUMERIC -> number
types.setTypeParser(20, (v) => (v === null ? null : parseInt(v, 10))); // BIGINT (COUNT, SUM of ints) -> number

if (!process.env.DATABASE_URL) {
  console.error(
    "DATABASE_URL is not set. Copy .env.example to .env and fill it in (see README)."
  );
}

const isLocal = /@(localhost|127\.0\.0\.1)/.test(
  process.env.DATABASE_URL || ""
);
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl:
    isLocal || process.env.DB_SSL === "false"
      ? false
      : { rejectUnauthorized: false }, // Supabase needs SSL
  max: 5,
});

pool.on("error", (e) => console.error("Unexpected DB pool error:", e.message));
module.exports = pool;
```

The connection string comes from the environment variable `DATABASE_URL` (a `.env` file locally, the Render dashboard in the cloud).

### 3.3 Screens

**TODO:** add a screenshot of each screen (browser) and of the code that implements it (editor). Each screen is one table, handled by the same generic code in `public/manage.js` (UI) and `server.js` (`/api/t/:table`).

| #   | Screen                           | Tables                               | What it does                                                                         | Code                                             |
| --- | -------------------------------- | ------------------------------------ | ------------------------------------------------------------------------------------ | ------------------------------------------------ |
| 1   | Login                            | `app_user`, `user_group`             | Checks the password with the PL/pgSQL function `authenticate_user`, opens a session  | `public/login.html`, `server.js` (`/api/login`)  |
| 2   | Dashboard                        | all business tables                  | KPIs and charts for admin and manager                                                | `public/index.html`, `public/app.js`             |
| 3   | Power plants / Energy types      | `power_plant`, `energy_type`         | Add, edit, delete; energy type is a drop-down                                        | `public/manage.js`                               |
| 4   | Generation units                 | `generation_unit`                    | Add, edit, delete units of a plant                                                   | `public/manage.js`                               |
| 5   | Employees                        | `employee`                           | Add, edit, delete; supervisor is a drop-down. Salary changes are logged by a trigger | `public/manage.js`                               |
| 6   | Customers / Contracts / Invoices | `customer`, `contract`, `invoice`    | Add, edit, delete; empty invoice amount is filled by a trigger                       | `public/manage.js`                               |
| 7   | Production log / Weather log     | `production_log`, `weather_log`      | Add, edit, delete daily records                                                      | `public/manage.js`                               |
| 8   | Maintenance / Maintenance staff  | `maintenance`, `performs`            | Add, edit, delete jobs and who worked on them; a trigger updates the unit status     | `public/manage.js`                               |
| 9   | Users                            | `app_user`, `user_group`             | Admin creates users, assigns groups, resets passwords                                | `public/manage.js`                               |
| 10  | Reports                          | all                                  | Runs Q1 to Q15 live                                                                  | `public/manage.js`, `server.js` (`/api/reports`) |
| 11  | Billing actions                  | `invoice`, `contract`, `power_plant` | Calls the PL/pgSQL procedures and functions                                          | `public/manage.js`, `server.js` (`/api/proc/*`)  |

**TODO:** one screenshot per row above, for example: login with a wrong password, an add dialog, an edit dialog, a delete confirmation, a report result, the billing actions page, the same menu seen as a technician and as a customer (to show the user groups).

### 3.4 Roles

| Group      | Access                                                   |
| ---------- | -------------------------------------------------------- |
| admin      | everything, including users and the audit log            |
| manager    | all business data, reports, billing actions, audit log   |
| engineer   | units, maintenance, production and weather logs; reports |
| technician | units, maintenance, production and weather logs          |
| customer   | read-only: own customer record, contracts and invoices   |

---

## 4. GitHub

- Repository:https://github.com/SinaSalimi-git/renewable-energy-database-app-final
- Deployed application: renewable-energy-database-appication
- Database: Supabase project **TODO** _name_

The repository contains the ER diagrams (`erd/`), DDL (`ddl/`), DML (`dml/`), SQL queries with result screenshots (`queries/`),
PL/pgSQL code (`plsql/`), the web application (`public/`, `server.js`, `tables.js`, `db.js`) and this report (`report/`).
The `README.md` explains how to create the database, run the application and deploy it.

### Contribution of each member

| Member      | Contribution                                                        |
| ----------- | ------------------------------------------------------------------- |
| SINA SALIMI | Designed the ER diagram and created the database schema and tables. |

    Prepared SQL queries, DDL and DML scripts, and implemented database
    Developed the web application and integrated it with the Supabase database.
    Implemented PL/pgSQL functions, procedures and triggers, and tested database operations.
    Prepared the project report, README documentation, and assisted with testing and deployment. |

|
