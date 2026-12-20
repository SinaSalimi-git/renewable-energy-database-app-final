-- Q8. Generation units that have never had any maintenance.
-- Uses: set operator EXCEPT (MINUS in Oracle), subquery with IN, JOIN, TO_CHAR (date)
SELECT g.serial_no,
       g.unit_type,
       p.plant_name,
       TO_CHAR(g.install_date, 'DD Mon YYYY') AS installed     -- date as text: 10 Apr 2019
FROM generation_unit g
JOIN power_plant p ON p.plant_id = g.plant_id                  -- plant name of the unit
WHERE g.unit_id IN (                                           -- keep units whose id is in this list:
        SELECT unit_id FROM generation_unit                    -- all units (14)
        EXCEPT                                                 -- minus
        SELECT unit_id FROM maintenance)                       -- units that had a repair (9)
ORDER BY p.plant_name, g.serial_no;                            -- = 5 units never repaired
-- EXCEPT returns rows of the first SELECT that are not in the second (Oracle calls it MINUS).
