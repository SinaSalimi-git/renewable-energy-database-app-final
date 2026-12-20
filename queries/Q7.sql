-- Q7. Employees who worked more maintenance hours than EVERY employee of 'Sunfield Alpha'.
-- Uses: JOIN, SUM, GROUP BY, HAVING with a multiple-row subquery and the ALL operator
SELECT e.first_name,
       e.last_name,
       p.plant_name,
       SUM(pf.hours_worked) AS total_hours                     -- all hours of this employee
FROM employee e
JOIN performs pf   ON pf.employee_id = e.employee_id           -- maintenance jobs of the employee
JOIN power_plant p ON p.plant_id = e.plant_id                  -- plant where he/she works
GROUP BY e.employee_id, e.first_name, e.last_name, p.plant_name  -- one group = one employee
HAVING SUM(pf.hours_worked) > ALL (                            -- > ALL = more than the biggest value in the list
        SELECT SUM(pf2.hours_worked)                           -- subquery returns a LIST:
        FROM performs pf2                                      -- total hours of each Sunfield Alpha employee
        JOIN employee e2    ON e2.employee_id = pf2.employee_id
        JOIN power_plant p2 ON p2.plant_id = e2.plant_id
        WHERE p2.plant_name = 'Sunfield Alpha'
        GROUP BY e2.employee_id)                               -- here: 58, 42, 6 -> so we need more than 58
ORDER BY total_hours DESC;                                     -- hardest worker first
