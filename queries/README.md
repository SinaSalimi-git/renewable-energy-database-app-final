# Queries

15 SQL queries (`Q1.sql` ... `Q15.sql`) with joins, subqueries, GROUP BY / HAVING, set operators, CASE and date/number/character
functions. `Q1.png` ... `Q15.png` are the screenshots of the results from Supabase.

The web app runs these same files: **Manage data → Reports** reads `queries/Q*.sql` and shows the result of each one,
so the SQL in the report, in the repository and in the app can never drift apart. To add a report, add a `Q16.sql` whose first
comment line looks like `-- Q16. Title of the report.`

| # | Topic |
| --- | --- |
| Q1 | Monthly production per plant (total and daily average) |
| Q2 | Plants producing more per day than the overall average (subquery in HAVING) |
| Q3 | Wind plants: windy days vs calm days (4-table join, CASE) |
| Q4 | CO₂ avoided per energy type, formatted |
| Q5 | Units with maintenance cost above 3000 (HAVING, COALESCE) |
| Q6 | Staff list with supervisor (self join) |
| Q7 | Employees with more maintenance hours than every Sunfield Alpha employee (> ALL) |
| Q8 | Units that never had maintenance (EXCEPT) |
| Q9 | Invoice payment status (paid, late, overdue) |
| Q10 | Contracts expiring in the next 90 days |
| Q11 | Billing summary by energy type |
| Q12 | Units per plant and status (LEFT JOIN) |
| Q13 | Customers and contracts by customer type |
| Q14 | Salary statistics by position |
| Q15 | Average weather by plant |
