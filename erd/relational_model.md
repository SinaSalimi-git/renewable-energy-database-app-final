# Relational model (14 tables)

PK = primary key, FK = foreign key, UK = unique, NN = not null. `ON DELETE CASCADE` is written out where used; every other FK blocks deletion of a row that is still referenced.

## Business tables

| Table | Columns | Keys | Constraints / defaults |
| --- | --- | --- | --- |
| **energy_type** | type_id, type_name, co2_saved_kg_per_mwh | PK type_id | type_name NN UK; co2 default 0 |
| **power_plant** | plant_id, plant_name, capacity_mw, commission_date, status, city, region, type_id | PK plant_id; FK type_id → energy_type | plant_name NN; capacity_mw NN, CHECK > 0; status default 'active'; type_id NN |
| **generation_unit** | unit_id, plant_id, serial_no, unit_type, rated_kw, install_date, status | PK unit_id; FK plant_id → power_plant | serial_no NN UK; rated_kw NN, CHECK > 0; status default 'operational' |
| **employee** | employee_id, first_name, last_name, position, hire_date, salary, plant_id, supervisor_id | PK employee_id; FK plant_id → power_plant; FK supervisor_id → employee (self) | names NN; hire_date default CURRENT_DATE; salary CHECK > 0; plant_id NN |
| **production_log** | plant_id, log_date, kwh_produced, operating_hours | PK (plant_id, log_date); FK plant_id → power_plant **ON DELETE CASCADE** | kwh_produced NN, CHECK >= 0; operating_hours CHECK 0..24 |
| **weather_log** | plant_id, record_date, wind_speed_ms, solar_irradiance, avg_temp_c | PK (plant_id, record_date); FK plant_id → power_plant **ON DELETE CASCADE** | — |
| **maintenance** | maintenance_id, unit_id, maint_type, start_date, end_date, cost | PK maintenance_id; FK unit_id → generation_unit | start_date NN; cost default 0, CHECK >= 0 |
| **performs** (M:N employee–maintenance) | employee_id, maintenance_id, hours_worked | PK (employee_id, maintenance_id); FK → employee; FK → maintenance | hours_worked CHECK > 0 |
| **customer** | customer_id, customer_name, customer_type, email, city | PK customer_id | customer_name NN; customer_type default 'residential'; email UK |
| **contract** | contract_id, customer_id, plant_id, start_date, end_date, price_per_kwh | PK contract_id; FK customer_id → customer; FK plant_id → power_plant | start_date NN; price_per_kwh NN, CHECK > 0 |
| **invoice** | invoice_id, contract_id, issue_date, due_date, paid_date, kwh_billed, amount | PK invoice_id; FK contract_id → contract | issue_date default CURRENT_DATE; due_date, kwh_billed, amount NN; kwh_billed and amount CHECK >= 0 |

## System tables (login, roles, audit)

| Table | Columns | Keys | Constraints / defaults |
| --- | --- | --- | --- |
| **user_group** | group_id, group_name, description | PK group_id | group_name NN UK, CHECK in (admin, manager, engineer, technician, customer) |
| **app_user** | user_id, username, password_hash, group_id, employee_id, customer_id, is_active, created_at, last_login | PK user_id; FK group_id → user_group; FK employee_id → employee **ON DELETE SET NULL**; FK customer_id → customer **ON DELETE SET NULL** | username NN UK; password_hash NN (bcrypt); employee_id UK; customer_id UK; is_active default TRUE; created_at default now; CHECK (employee_id IS NULL OR customer_id IS NULL) |
| **audit_log** | log_id, table_name, record_id, action, old_value, new_value, changed_at, changed_by | PK log_id | changed_at default now; changed_by default CURRENT_USER. Filled by the trigger `employee_salary_audit` |

## Relationships

energy_type 1—N power_plant · power_plant 1—N generation_unit · power_plant 1—N employee · power_plant 1—N production_log · power_plant 1—N weather_log · power_plant 1—N contract · customer 1—N contract · contract 1—N invoice · generation_unit 1—N maintenance · employee M—N maintenance (via performs) · employee 1—N employee (supervises) · user_group 1—N app_user · employee 1—0..1 app_user · customer 1—0..1 app_user
