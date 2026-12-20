-- Q12. Number of generation units by power plant and status.
-- Uses: LEFT JOIN, COUNT, GROUP BY and ORDER BY.

SELECT p.plant_name,
       g.status,

       COUNT(g.unit_id) AS total_units
       -- Counts the generation units in each group.

FROM power_plant p

LEFT JOIN generation_unit g ON g.plant_id = p.plant_id
-- Connects each power plant to its generation units.
-- LEFT JOIN keeps plants even if they have no generation units.

GROUP BY p.plant_id, p.plant_name, g.status
-- Groups units according to their power plant and operational status.

ORDER BY p.plant_name, g.status;
-- Sorts the results by plant name and status.
