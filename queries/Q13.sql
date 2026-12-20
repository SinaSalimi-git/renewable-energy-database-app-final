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
