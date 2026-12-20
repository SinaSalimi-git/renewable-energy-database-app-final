-- Q3. Wind plants: average production on windy days (>= 8 m/s) compared with calm days.
-- Uses: JOIN of 4 tables (production and weather matched on plant AND date), CASE, WHERE, COUNT, AVG
SELECT p.plant_name,
       CASE WHEN w.wind_speed_ms >= 8 THEN 'Windy (>= 8 m/s)'   -- CASE = IF-THEN-ELSE:
            ELSE 'Calm (< 8 m/s)' END        AS wind_condition, -- every day gets a label
       COUNT(*)                              AS days,           -- how many days with this label
       ROUND(AVG(w.wind_speed_ms), 2)        AS avg_wind_ms,    -- average wind on those days
       ROUND(AVG(l.kwh_produced), 2)         AS avg_daily_kwh   -- average production on those days
FROM power_plant p
JOIN energy_type t    ON t.type_id = p.type_id                  -- to know the plant type
JOIN production_log l ON l.plant_id = p.plant_id                -- production of the plant
JOIN weather_log w    ON w.plant_id = l.plant_id                -- weather of the SAME plant
                     AND w.record_date = l.log_date             -- on the SAME day (two conditions)
WHERE t.type_name = 'Wind'                                      -- only wind plants
GROUP BY p.plant_name,                                          -- one group = one plant + one label
         CASE WHEN w.wind_speed_ms >= 8 THEN 'Windy (>= 8 m/s)'
              ELSE 'Calm (< 8 m/s)' END
ORDER BY p.plant_name, wind_condition DESC;                     -- Windy first, then Calm
