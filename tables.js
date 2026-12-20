// Table configuration used by the generic insert / update / delete API.
// Only tables and columns listed here can be touched from the browser, and only by the
// user groups named in `read` / `write`.  (Values always go through $1, $2 ... parameters.)

const STAFF = ["admin", "manager", "engineer", "technician"];
const MGMT  = ["admin", "manager"];
const FIELD = ["admin", "manager", "engineer", "technician"];

const STATUS_PLANT = ["active", "under_maintenance", "inactive"];
const STATUS_UNIT  = ["operational", "faulty", "under_maintenance"];

// col: name, label, type (text|number|date|select|password|bool), required, ref (lookup), options, readonly
const TABLES = {
  energy_type: {
    title: "Energy types", group: "Plants", pk: ["type_id"], serial: true, order: "type_id",
    read: STAFF, write: MGMT,
    cols: [
      { name: "type_id", label: "ID", type: "number", readonly: true },
      { name: "type_name", label: "Type name", type: "text", required: true },
      { name: "co2_saved_kg_per_mwh", label: "CO₂ saved (kg/MWh)", type: "number" }
    ]
  },
  power_plant: {
    title: "Power plants", group: "Plants", pk: ["plant_id"], serial: true, order: "plant_id",
    read: STAFF, write: MGMT,
    cols: [
      { name: "plant_id", label: "ID", type: "number", readonly: true },
      { name: "plant_name", label: "Plant name", type: "text", required: true },
      { name: "type_id", label: "Energy type", type: "select", ref: "energy_type", required: true },
      { name: "capacity_mw", label: "Capacity (MW)", type: "number", required: true },
      { name: "commission_date", label: "Commissioned", type: "date" },
      { name: "status", label: "Status", type: "select", options: STATUS_PLANT },
      { name: "city", label: "City", type: "text" },
      { name: "region", label: "Region", type: "text" }
    ]
  },
  generation_unit: {
    title: "Generation units", group: "Plants", pk: ["unit_id"], serial: true, order: "unit_id",
    read: STAFF, write: FIELD,
    cols: [
      { name: "unit_id", label: "ID", type: "number", readonly: true },
      { name: "plant_id", label: "Plant", type: "select", ref: "power_plant", required: true },
      { name: "serial_no", label: "Serial no.", type: "text", required: true },
      { name: "unit_type", label: "Unit type", type: "select", options: ["solar_array", "inverter", "wind_turbine", "hydro_turbine"] },
      { name: "rated_kw", label: "Rated (kW)", type: "number", required: true },
      { name: "install_date", label: "Installed", type: "date" },
      { name: "status", label: "Status", type: "select", options: STATUS_UNIT }
    ]
  },
  employee: {
    title: "Employees", group: "People", pk: ["employee_id"], serial: true, order: "employee_id",
    read: MGMT, write: MGMT,
    cols: [
      { name: "employee_id", label: "ID", type: "number", readonly: true },
      { name: "first_name", label: "First name", type: "text", required: true },
      { name: "last_name", label: "Last name", type: "text", required: true },
      { name: "position", label: "Position", type: "select", options: ["Director", "Manager", "Engineer", "Technician"] },
      { name: "hire_date", label: "Hire date", type: "date" },
      { name: "salary", label: "Salary", type: "number" },
      { name: "plant_id", label: "Plant", type: "select", ref: "power_plant", required: true },
      { name: "supervisor_id", label: "Supervisor", type: "select", ref: "employee" }
    ]
  },
  customer: {
    title: "Customers", group: "Sales", pk: ["customer_id"], serial: true, order: "customer_id",
    read: [...MGMT, "customer"], write: MGMT, customerFilter: "customer_id = $1",
    cols: [
      { name: "customer_id", label: "ID", type: "number", readonly: true },
      { name: "customer_name", label: "Name", type: "text", required: true },
      { name: "customer_type", label: "Type", type: "select", options: ["residential", "commercial", "industrial"] },
      { name: "email", label: "E-mail", type: "text" },
      { name: "city", label: "City", type: "text" }
    ]
  },
  contract: {
    title: "Contracts", group: "Sales", pk: ["contract_id"], serial: true, order: "contract_id",
    read: [...MGMT, "customer"], write: MGMT, customerFilter: "customer_id = $1",
    cols: [
      { name: "contract_id", label: "ID", type: "number", readonly: true },
      { name: "customer_id", label: "Customer", type: "select", ref: "customer", required: true },
      { name: "plant_id", label: "Plant", type: "select", ref: "power_plant", required: true },
      { name: "start_date", label: "Start", type: "date", required: true },
      { name: "end_date", label: "End", type: "date" },
      { name: "price_per_kwh", label: "Price per kWh", type: "number", required: true }
    ]
  },
  invoice: {
    title: "Invoices", group: "Sales", pk: ["invoice_id"], serial: true, order: "invoice_id",
    read: [...MGMT, "customer"], write: MGMT,
    customerFilter: "contract_id IN (SELECT contract_id FROM contract WHERE customer_id = $1)",
    cols: [
      { name: "invoice_id", label: "ID", type: "number", readonly: true },
      { name: "contract_id", label: "Contract", type: "select", ref: "contract", required: true },
      { name: "issue_date", label: "Issued (default today)", type: "date" },
      { name: "due_date", label: "Due", type: "date", required: true },
      { name: "paid_date", label: "Paid", type: "date" },
      { name: "kwh_billed", label: "kWh billed", type: "number", required: true },
      { name: "amount", label: "Amount (empty = kWh × price)", type: "number" }
    ]
  },
  production_log: {
    title: "Production log", group: "Operations", pk: ["plant_id", "log_date"], order: "log_date DESC, plant_id",
    read: STAFF, write: FIELD,
    cols: [
      { name: "plant_id", label: "Plant", type: "select", ref: "power_plant", required: true },
      { name: "log_date", label: "Date", type: "date", required: true },
      { name: "kwh_produced", label: "kWh produced", type: "number", required: true },
      { name: "operating_hours", label: "Operating hours", type: "number" }
    ]
  },
  weather_log: {
    title: "Weather log", group: "Operations", pk: ["plant_id", "record_date"], order: "record_date DESC, plant_id",
    read: STAFF, write: FIELD,
    cols: [
      { name: "plant_id", label: "Plant", type: "select", ref: "power_plant", required: true },
      { name: "record_date", label: "Date", type: "date", required: true },
      { name: "wind_speed_ms", label: "Wind (m/s)", type: "number" },
      { name: "solar_irradiance", label: "Solar irradiance", type: "number" },
      { name: "avg_temp_c", label: "Avg temp (°C)", type: "number" }
    ]
  },
  maintenance: {
    title: "Maintenance", group: "Operations", pk: ["maintenance_id"], serial: true, order: "maintenance_id",
    read: STAFF, write: FIELD,
    cols: [
      { name: "maintenance_id", label: "ID", type: "number", readonly: true },
      { name: "unit_id", label: "Unit", type: "select", ref: "generation_unit", required: true },
      { name: "maint_type", label: "Type", type: "select", options: ["preventive", "corrective", "inspection"] },
      { name: "start_date", label: "Start", type: "date", required: true },
      { name: "end_date", label: "End (empty = in progress)", type: "date" },
      { name: "cost", label: "Cost", type: "number" }
    ]
  },
  performs: {
    title: "Maintenance staff", group: "Operations", pk: ["employee_id", "maintenance_id"], order: "maintenance_id, employee_id",
    read: STAFF, write: FIELD,
    cols: [
      { name: "employee_id", label: "Employee", type: "select", ref: "employee", required: true },
      { name: "maintenance_id", label: "Maintenance job", type: "select", ref: "maintenance", required: true },
      { name: "hours_worked", label: "Hours worked", type: "number" }
    ]
  },
  app_user: {
    title: "Users", group: "Administration", pk: ["user_id"], serial: true, order: "user_id",
    read: ["admin"], write: ["admin"],
    select: "user_id, username, group_id, employee_id, customer_id, is_active, created_at, last_login", // never password_hash
    cols: [
      { name: "user_id", label: "ID", type: "number", readonly: true },
      { name: "username", label: "Username", type: "text", required: true },
      { name: "password", label: "Password (empty = keep)", type: "password", db: "password_hash", requiredOnInsert: true,
        wrap: ph => `crypt(${ph}, gen_salt('bf'))`, virtual: true },
      { name: "group_id", label: "Group", type: "select", ref: "user_group", required: true },
      { name: "employee_id", label: "Employee (staff)", type: "select", ref: "employee" },
      { name: "customer_id", label: "Customer", type: "select", ref: "customer" },
      { name: "is_active", label: "Active", type: "bool" },
      { name: "created_at", label: "Created", type: "text", readonly: true },
      { name: "last_login", label: "Last login", type: "text", readonly: true }
    ]
  },
  user_group: {
    title: "User groups", group: "Administration", pk: ["group_id"], order: "group_id",
    read: ["admin"], write: [],
    cols: [
      { name: "group_id", label: "ID", type: "number", readonly: true },
      { name: "group_name", label: "Group", type: "text", readonly: true },
      { name: "description", label: "Role", type: "text", readonly: true }
    ]
  },
  audit_log: {
    title: "Audit log", group: "Administration", pk: ["log_id"], order: "log_id DESC",
    read: MGMT, write: [],
    cols: [
      { name: "log_id", label: "ID", type: "number", readonly: true },
      { name: "table_name", label: "Table", type: "text", readonly: true },
      { name: "record_id", label: "Record", type: "number", readonly: true },
      { name: "action", label: "Action", type: "text", readonly: true },
      { name: "old_value", label: "Old", type: "text", readonly: true },
      { name: "new_value", label: "New", type: "text", readonly: true },
      { name: "changed_at", label: "When", type: "text", readonly: true },
      { name: "changed_by", label: "By", type: "text", readonly: true }
    ]
  }
};

// Drop-down sources for foreign keys: id + readable label.
const LOOKUPS = {
  energy_type:     { groups: STAFF, sql: "SELECT type_id AS id, type_name AS label FROM energy_type ORDER BY 2" },
  power_plant:     { groups: [...STAFF, "customer"], sql: "SELECT plant_id AS id, plant_name AS label FROM power_plant ORDER BY 2" },
  generation_unit: { groups: STAFF, sql: "SELECT g.unit_id AS id, g.serial_no || ' (' || p.plant_name || ')' AS label FROM generation_unit g JOIN power_plant p ON p.plant_id = g.plant_id ORDER BY 2" },
  employee:        { groups: STAFF, sql: "SELECT employee_id AS id, first_name || ' ' || last_name AS label FROM employee ORDER BY 2" },
  maintenance:     { groups: STAFF, sql: "SELECT m.maintenance_id AS id, '#' || m.maintenance_id || ' ' || g.serial_no || ' ' || m.start_date AS label FROM maintenance m JOIN generation_unit g ON g.unit_id = m.unit_id ORDER BY m.maintenance_id" },
  customer:        { groups: [...MGMT, "customer"], sql: "SELECT customer_id AS id, customer_name AS label FROM customer ORDER BY 2",
                     customerSql: "SELECT customer_id AS id, customer_name AS label FROM customer WHERE customer_id = $1" },
  contract:        { groups: [...MGMT, "customer"], customerSql: "SELECT ct.contract_id AS id, '#' || ct.contract_id || ' ' || p.plant_name AS label FROM contract ct JOIN power_plant p ON p.plant_id = ct.plant_id WHERE ct.customer_id = $1 ORDER BY ct.contract_id", sql: "SELECT ct.contract_id AS id, '#' || ct.contract_id || ' ' || c.customer_name || ' / ' || p.plant_name AS label FROM contract ct JOIN customer c ON c.customer_id = ct.customer_id JOIN power_plant p ON p.plant_id = ct.plant_id ORDER BY ct.contract_id" },
  user_group:      { groups: ["admin"], sql: "SELECT group_id AS id, group_name AS label FROM user_group ORDER BY 1" }
};

module.exports = { TABLES, LOOKUPS, STAFF, MGMT };
