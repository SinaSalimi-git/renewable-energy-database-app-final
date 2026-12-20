-- Q6. Staff list: full name, position, plant, years of service and supervisor.
-- Uses: self join (employee -> employee), LEFT JOIN, CONCAT, || , UPPER, COALESCE, date arithmetic, TRUNC
SELECT CONCAT(e.first_name, ' ', UPPER(e.last_name))          AS employee,          -- 'Ali' + ' ' + 'DEMIR'
       e.position,
       p.plant_name,
       TRUNC((CURRENT_DATE - e.hire_date) / 365.25)           AS years_of_service,  -- days since hire / 365.25, TRUNC = full years
       COALESCE(s.first_name || ' ' || UPPER(s.last_name),                          -- || gives NULL if there is no supervisor
                'No supervisor')                              AS supervisor         -- COALESCE replaces that NULL with text
FROM employee e                                                                     -- e = the employee
JOIN power_plant p   ON p.plant_id = e.plant_id                                     -- plant where he/she works
LEFT JOIN employee s ON s.employee_id = e.supervisor_id                             -- s = the SAME table again = the supervisor
ORDER BY p.plant_name, years_of_service DESC;                                       -- by plant, most experienced first
-- Self join: employee is joined to itself, because the supervisor is also an employee.
-- LEFT JOIN keeps the Director (supervisor_id is NULL); a normal JOIN would drop him.
-- CONCAT skips NULL and would return ' ', so for the supervisor we use || and then COALESCE.
