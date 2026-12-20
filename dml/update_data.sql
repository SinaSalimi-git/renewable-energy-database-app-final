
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