-- Renewable Energy Management System: PostgreSQL schema (CMPE343 term project)
-- Run the whole file in the Supabase SQL editor. Safe to re-run: it drops tables first.

DROP TABLE IF EXISTS maintenance       CASCADE;
DROP TABLE IF EXISTS plant_assignment  CASCADE;
DROP TABLE IF EXISTS invoice           CASCADE;
DROP TABLE IF EXISTS contract          CASCADE;
DROP TABLE IF EXISTS energy_production CASCADE;
DROP TABLE IF EXISTS equipment         CASCADE;
DROP TABLE IF EXISTS power_plant       CASCADE;
DROP TABLE IF EXISTS employee          CASCADE;
DROP TABLE IF EXISTS customer          CASCADE;
DROP TABLE IF EXISTS energy_source     CASCADE;
DROP TABLE IF EXISTS site              CASCADE;

-- 1. Site: physical location of a plant
CREATE TABLE site (
    site_id    INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name       VARCHAR(100) NOT NULL UNIQUE,
    region     VARCHAR(100) NOT NULL,
    address    VARCHAR(200),
    latitude   NUMERIC(9,6) CHECK (latitude  BETWEEN -90  AND 90),
    longitude  NUMERIC(9,6) CHECK (longitude BETWEEN -180 AND 180)
);

-- 2. Energy source: solar, wind, hydro, biomass, ...
CREATE TABLE energy_source (
    source_id    INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name         VARCHAR(50) NOT NULL UNIQUE,
    description  TEXT
);

-- 3. Power plant: one site, one energy source
CREATE TABLE power_plant (
    plant_id           INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    site_id            INT NOT NULL REFERENCES site(site_id)          ON DELETE RESTRICT,
    source_id          INT NOT NULL REFERENCES energy_source(source_id) ON DELETE RESTRICT,
    name               VARCHAR(100) NOT NULL UNIQUE,
    capacity_mw        NUMERIC(10,2) NOT NULL CHECK (capacity_mw > 0),
    commissioned_date  DATE NOT NULL,
    status             VARCHAR(20) NOT NULL DEFAULT 'operational'
                       CHECK (status IN ('operational', 'under_maintenance', 'decommissioned'))
);

-- 4. Equipment: panels, turbines, inverters, batteries
CREATE TABLE equipment (
    equipment_id    INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    plant_id        INT NOT NULL REFERENCES power_plant(plant_id) ON DELETE CASCADE,
    equipment_type  VARCHAR(50) NOT NULL,
    model           VARCHAR(100),
    install_date    DATE NOT NULL,
    status          VARCHAR(20) NOT NULL DEFAULT 'operational'
                    CHECK (status IN ('operational', 'faulty', 'retired'))
);

-- 5. Energy production: readings of energy generated
CREATE TABLE energy_production (
    production_id  INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    plant_id       INT NOT NULL REFERENCES power_plant(plant_id) ON DELETE CASCADE,
    reading_time   TIMESTAMP NOT NULL,
    kwh_generated  NUMERIC(12,2) NOT NULL CHECK (kwh_generated >= 0),
    UNIQUE (plant_id, reading_time)
);

-- 6. Customer: buyers or consumers of the energy
CREATE TABLE customer (
    customer_id    INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name           VARCHAR(150) NOT NULL,
    customer_type  VARCHAR(20) NOT NULL
                   CHECK (customer_type IN ('residential', 'commercial', 'industrial', 'grid')),
    email          VARCHAR(150) UNIQUE,
    phone          VARCHAR(30),
    city           VARCHAR(100)
);

-- 7. Contract: supply agreement between a customer and a plant
CREATE TABLE contract (
    contract_id    INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    customer_id    INT NOT NULL REFERENCES customer(customer_id)   ON DELETE RESTRICT,
    plant_id       INT NOT NULL REFERENCES power_plant(plant_id)   ON DELETE RESTRICT,
    start_date     DATE NOT NULL,
    end_date       DATE NOT NULL,
    price_per_kwh  NUMERIC(8,4) NOT NULL CHECK (price_per_kwh > 0),
    CHECK (end_date > start_date)
);

-- 8. Invoice: charges per billing period
CREATE TABLE invoice (
    invoice_id    INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    contract_id   INT NOT NULL REFERENCES contract(contract_id) ON DELETE RESTRICT,
    issue_date    DATE NOT NULL DEFAULT CURRENT_DATE,
    period_start  DATE NOT NULL,
    period_end    DATE NOT NULL,
    kwh_consumed  NUMERIC(12,2) NOT NULL CHECK (kwh_consumed >= 0),
    amount        NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    paid_status   VARCHAR(10) NOT NULL DEFAULT 'pending'
                  CHECK (paid_status IN ('pending', 'paid', 'overdue')),
    CHECK (period_end >= period_start)
);

-- 9. Employee: staff who operate and maintain plants
CREATE TABLE employee (
    employee_id  INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    full_name    VARCHAR(150) NOT NULL,
    role         VARCHAR(80) NOT NULL,
    hire_date    DATE NOT NULL,
    salary       NUMERIC(10,2) NOT NULL CHECK (salary > 0)
);

-- 10. Plant assignment: junction table for the many-to-many link employee <-> plant
CREATE TABLE plant_assignment (
    assignment_id  INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    employee_id    INT NOT NULL REFERENCES employee(employee_id)    ON DELETE CASCADE,
    plant_id       INT NOT NULL REFERENCES power_plant(plant_id)    ON DELETE CASCADE,
    assigned_date  DATE NOT NULL DEFAULT CURRENT_DATE,
    UNIQUE (employee_id, plant_id)
);

-- 11. Maintenance: maintenance and repair records
CREATE TABLE maintenance (
    maintenance_id    INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    equipment_id      INT NOT NULL REFERENCES equipment(equipment_id) ON DELETE CASCADE,
    employee_id       INT REFERENCES employee(employee_id) ON DELETE SET NULL,
    maintenance_date  DATE NOT NULL,
    maintenance_type  VARCHAR(20) NOT NULL
                      CHECK (maintenance_type IN ('preventive', 'corrective', 'inspection')),
    cost              NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (cost >= 0),
    description       TEXT
);

-- Indexes on foreign keys, which speed up the joins in the report queries
CREATE INDEX idx_power_plant_site       ON power_plant(site_id);
CREATE INDEX idx_power_plant_source     ON power_plant(source_id);
CREATE INDEX idx_equipment_plant        ON equipment(plant_id);
CREATE INDEX idx_contract_customer      ON contract(customer_id);
CREATE INDEX idx_contract_plant         ON contract(plant_id);
CREATE INDEX idx_invoice_contract       ON invoice(contract_id);
CREATE INDEX idx_assignment_plant       ON plant_assignment(plant_id);
CREATE INDEX idx_maintenance_equipment  ON maintenance(equipment_id);
CREATE INDEX idx_maintenance_employee   ON maintenance(employee_id);
