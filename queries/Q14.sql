-- Q14. Employee salary summary by job position.
-- Uses: COUNT, AVG, ROUND, MIN, MAX, GROUP BY and ORDER BY.

SELECT position,

       COUNT(*) AS total_employees,
       -- Counts the number of employees in each position.

       ROUND(AVG(salary), 2) AS average_salary,
       -- Calculates the average salary for each position.

       MIN(salary) AS lowest_salary,
       -- Finds the lowest salary in each position.

       MAX(salary) AS highest_salary
       -- Finds the highest salary in each position.

FROM employee

GROUP BY position
-- Groups employees according to their job position.

ORDER BY average_salary DESC;
-- Displays positions from highest to lowest average salary.
