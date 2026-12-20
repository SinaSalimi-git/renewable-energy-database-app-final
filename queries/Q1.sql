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
