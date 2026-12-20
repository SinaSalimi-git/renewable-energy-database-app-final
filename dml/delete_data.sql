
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
