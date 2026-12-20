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
