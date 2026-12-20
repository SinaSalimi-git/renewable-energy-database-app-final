
-- ============================================
-- RENEWABLE ENERGY MANAGEMENT SYSTEM
-- ============================================

-- 1. SITE
INSERT INTO site
(site_id, name, region, address, latitude, longitude)
VALUES
(1, 'Solar Site Istanbul', 'Marmara',
 'Istanbul, Turkey', 41.008200, 28.978400),
(2, 'Wind Site Izmir', 'Aegean',
 'Izmir, Turkey', 38.423700, 27.142800);

-- 2. ENERGY_SOURCE
INSERT INTO energy_source
(source_id, name, description)
VALUES
(1, 'solar', 'Energy generated from sunlight'),
(2, 'wind', 'Energy generated from wind'),
(3, 'hydro', 'Energy generated from water');

-- 3. POWER_PLANT
INSERT INTO power_plant
(plant_id, site_id, source_id, name,
 capacity_mw, commissioned_date, status)
VALUES
(1, 1, 1, 'Istanbul Solar Plant',
 100.00, '2022-05-10', 'operational'),
(2, 2, 2, 'Izmir Wind Plant',
 150.00, '2023-03-15', 'operational');

-- 4. EQUIPMENT
INSERT INTO equipment
(equipment_id, plant_id, equipment_type,
 model, install_date, status)
VALUES
(1, 1, 'Solar Panel', 'Solar-X100',
 '2022-06-01', 'operational'),
(2, 2, 'Wind Turbine', 'Wind-T200',
 '2023-04-01', 'operational');

-- 5. ENERGY_PRODUCTION
INSERT INTO energy_production
(production_id, plant_id, reading_time, kwh_generated)
VALUES
(1, 1, '2026-01-01 08:00:00', 25000.00),
(2, 1, '2026-01-02 08:00:00', 27000.00),
(3, 2, '2026-01-01 08:00:00', 35000.00);

-- 6. CUSTOMER
INSERT INTO customer
(customer_id, name, customer_type, email, phone, city)
VALUES
(1, 'John Smith', 'residential',
 'john@email.com', '5551234567', 'Istanbul'),
(2, 'ABC Company', 'commercial',
 'abc@email.com', '5559876543', 'Ankara'),
(3, 'XYZ Industries', 'industrial',
 'xyz@email.com', '5551112222', 'Izmir');

-- 7. EMPLOYEE
INSERT INTO employee
(employee_id, full_name, role, hire_date, salary)
VALUES
(1, 'Ali Yilmaz', 'Manager', '2024-01-10', 50000.00),
(2, 'Mehmet Demir', 'Technician', '2024-03-20', 30000.00),
(3, 'Ayse Kaya', 'Engineer', '2025-01-15', 40000.00);

-- 8. CONTRACT
INSERT INTO contract
(contract_id, customer_id, plant_id,
 start_date, end_date, price_per_kwh)
VALUES
(1, 1, 1, '2026-01-01', '2026-12-31', 0.1500),
(2, 2, 2, '2026-01-01', '2027-12-31', 0.1800),
(3, 3, 1, '2026-02-01', '2027-01-31', 0.1600);

-- 9. INVOICE
INSERT INTO invoice
(invoice_id, contract_id, issue_date,
 period_start, period_end, kwh_consumed,
 amount, paid_status)
VALUES
(1, 1, '2026-02-01', '2026-01-01',
 '2026-01-31', 25000.00, 3750.00, 'paid'),
(2, 2, '2026-02-01', '2026-01-01',
 '2026-01-31', 35000.00, 6300.00, 'pending'),
(3, 3, '2026-03-01', '2026-02-01',
 '2026-02-28', 20000.00, 3200.00, 'overdue');

-- 10. PLANT_ASSIGNMENT
INSERT INTO plant_assignment
(assignment_id, employee_id, plant_id, assigned_date)
VALUES
(1, 1, 1, '2026-01-01'),
(2, 2, 1, '2026-01-05'),
(3, 3, 2, '2026-01-10');

-- 11. MAINTENANCE
INSERT INTO maintenance
(maintenance_id, equipment_id, employee_id,
 maintenance_date, maintenance_type, cost, description)
VALUES
(1, 1, 2, '2026-02-01',
 'preventive', 1500.00, 'Regular solar panel inspection'),
(2, 2, 3, '2026-02-05',
 'corrective', 3000.00, 'Wind turbine repair'),
(3, 1, 2, '2026-03-01',
 'inspection', 500.00, 'Equipment safety inspection');
