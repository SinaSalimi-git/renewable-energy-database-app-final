-- Q4. CO2 emissions avoided by each energy type (in tonnes), formatted for a report.
-- Uses: JOIN of 3 tables, SUM, arithmetic, COUNT DISTINCT, TO_CHAR (number format)
SELECT t.type_name,
       COUNT(DISTINCT p.plant_id)                              AS plants,           -- each plant counted once (not once per day)
       TO_CHAR(SUM(l.kwh_produced) / 1000,                                          -- kWh / 1000 = MWh
               'FM999,999,990.00')                             AS total_mwh,        -- format: 18,012.50 (FM removes extra spaces)
       TO_CHAR(SUM(l.kwh_produced) / 1000 * t.co2_saved_kg_per_mwh / 1000,          -- MWh * kg per MWh = kg, / 1000 = tonnes
               'FM999,999,990.00')                             AS co2_saved_tonnes
FROM energy_type t
JOIN power_plant p    ON p.type_id = t.type_id                                      -- plants of each type
JOIN production_log l ON l.plant_id = p.plant_id                                    -- production of those plants
GROUP BY t.type_name, t.co2_saved_kg_per_mwh                                        -- one group = one energy type
ORDER BY SUM(l.kwh_produced) / 1000 * t.co2_saved_kg_per_mwh DESC;                  -- sort by the number, not by the text
