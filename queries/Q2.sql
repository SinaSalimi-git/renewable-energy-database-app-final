-- Q2. Plants that produce more per day than the average of all plants.
-- Uses: JOIN, AVG, ROUND, subquery inside HAVING
SELECT p.plant_name,
       p.capacity_mw,
       ROUND(AVG(l.kwh_produced), 2) AS avg_daily_kwh      -- average per day for this plant
FROM power_plant p
JOIN production_log l ON l.plant_id = p.plant_id           -- connect each production row to its plant
GROUP BY p.plant_name, p.capacity_mw                       -- one group = one plant
HAVING AVG(l.kwh_produced) >                                -- HAVING filters groups (WHERE can't use AVG)
       (SELECT AVG(kwh_produced) FROM production_log)      -- subquery: one number, the average of ALL plants
ORDER BY avg_daily_kwh DESC;                               -- best plant first
