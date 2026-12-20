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
