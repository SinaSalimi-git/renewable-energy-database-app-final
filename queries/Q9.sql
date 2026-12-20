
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
