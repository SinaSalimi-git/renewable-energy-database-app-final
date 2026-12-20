-- Q15. Average weather conditions by power plant.
-- Uses: INNER JOIN, COUNT, AVG, ROUND, GROUP BY and ORDER BY.

SELECT p.plant_name,

       COUNT(w.record_date) AS days_recorded,
       -- Counts the number of weather records for each plant.

       ROUND(AVG(w.wind_speed_ms), 2) AS avg_wind_speed,
       -- Calculates the average wind speed.

       ROUND(AVG(w.solar_irradiance), 2) AS avg_solar_irradiance,
       -- Calculates the average solar irradiance.

       ROUND(AVG(w.avg_temp_c), 2) AS avg_temperature
       -- Calculates the average temperature.

FROM power_plant p

INNER JOIN weather_log w ON w.plant_id = p.plant_id
-- Connects each weather record to its corresponding power plant.

GROUP BY p.plant_id, p.plant_name
-- Groups weather records according to each power plant.

ORDER BY p.plant_name;
-- Displays power plants alphabetically.
