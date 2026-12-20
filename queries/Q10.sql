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
