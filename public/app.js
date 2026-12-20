"use strict";

/* =========================================================
   Renewable Energy Management System – viewer
   Data comes from /api/data (window.DB), read live from PostgreSQL. Needs a login (admin or manager).
   ========================================================= */

const DB = window.DB;
const $ = (sel, root = document) => root.querySelector(sel);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

/* ---------- lookups ---------- */
const byId = (rows, key) => Object.fromEntries(rows.map(r => [r[key], r]));
const types = byId(DB.energy_type, "type_id");
const plants = byId(DB.power_plant, "plant_id");
const units = byId(DB.generation_unit, "unit_id");
const employees = byId(DB.employee, "employee_id");
const customers = byId(DB.customer, "customer_id");
const contracts = byId(DB.contract, "contract_id");

const TYPE_COLOR = { Solar: "var(--solar)", Wind: "var(--wind)", Hydro: "var(--hydro)" };
const plantType = id => types[plants[id].type_id].type_name;
const plantColor = id => TYPE_COLOR[plantType(id)];

/* ---------- formatting ---------- */
const nf = (n, d = 0) => Number(n).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const money = n => "€" + nf(n, 2);
const fmtDate = d => d ? new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "";
const label = s => String(s ?? "").replace(/_/g, " ").replace(/^./, c => c.toUpperCase());
const TODAY = "2026-12-20";

function badge(value) {
  const v = String(value ?? "").toLowerCase();
  const good = ["active", "operational", "paid", "preventive", "residential"];
  const warn = ["under_maintenance", "inspection", "pending", "in progress", "commercial"];
  const bad = ["faulty", "overdue", "corrective", "inactive", "decommissioned"];
  const cls = good.includes(v) ? "good" : warn.includes(v) ? "warn" : bad.includes(v) ? "bad" : "";
  return `<span class="badge ${cls}">${esc(label(value))}</span>`;
}

/* ---------- derived data ---------- */
const prod = DB.production_log;
const dates = [...new Set(prod.map(r => r.log_date))].sort();
const kwhByPlant = {}, hoursByPlant = {}, daysByPlant = {};
prod.forEach(r => {
  kwhByPlant[r.plant_id] = (kwhByPlant[r.plant_id] || 0) + r.kwh_produced;
  hoursByPlant[r.plant_id] = (hoursByPlant[r.plant_id] || 0) + (r.operating_hours || 0);
  daysByPlant[r.plant_id] = (daysByPlant[r.plant_id] || 0) + 1;
});
const staffHours = {};
DB.performs.forEach(p => staffHours[p.maintenance_id] = (staffHours[p.maintenance_id] || 0) + p.hours_worked);
const co2Kg = (plantId, kwh) => kwh / 1000 * types[plants[plantId].type_id].co2_saved_kg_per_mwh;
const empName = id => id ? `${employees[id].first_name} ${employees[id].last_name}` : "";

/* =========================================================
   Table definitions: columns + rows (foreign keys resolved)
   col: key, label, type (text|num|money|date|badge), digits
   ========================================================= */
const TABLES = {
  plants: {
    title: "Power plants", group: "Operations",
    rows: () => DB.power_plant.map(p => ({
      ID: p.plant_id, plant_name: p.plant_name, type: plantType(p.plant_id), capacity_mw: p.capacity_mw,
      commission_date: p.commission_date, status: p.status, city: p.city, region: p.region,
      energy_mwh: (kwhByPlant[p.plant_id] || 0) / 1000,
      avg_hours: hoursByPlant[p.plant_id] / daysByPlant[p.plant_id],
      _plant: p.plant_id
    })),
    cols: [
      ["ID", "ID", "num"], ["plant_name", "Plant"], ["type", "Type", "type"], ["capacity_mw", "Capacity (MW)", "num", 2],
      ["commission_date", "Commissioned", "date"], ["status", "Status", "badge"], ["city", "City"], ["region", "Region"],
      ["energy_mwh", "Energy produced (MWh)", "num", 1], ["avg_hours", "Avg hours/day", "num", 1]
    ],
    hint: "Click a plant to see it on the dashboard."
  },
  production: {
    title: "Production log", group: "Operations",
    rows: () => prod.map(r => ({ log_date: r.log_date, plant: plants[r.plant_id].plant_name, kwh: r.kwh_produced, hours: r.operating_hours, _plant: r.plant_id })),
    cols: [["log_date", "Date", "date"], ["plant", "Plant"], ["kwh", "Produced (kWh)", "num", 0], ["hours", "Operating hours", "num", 1]],
    filter: "plant"
  },
  weather: {
    title: "Weather log", group: "Operations",
    rows: () => DB.weather_log.map(r => ({ record_date: r.record_date, plant: plants[r.plant_id].plant_name, wind: r.wind_speed_ms, sun: r.solar_irradiance, temp: r.avg_temp_c, _plant: r.plant_id })),
    cols: [["record_date", "Date", "date"], ["plant", "Plant"], ["wind", "Wind (m/s)", "num", 1], ["sun", "Irradiance (kWh/m²)", "num", 1], ["temp", "Avg temp (°C)", "num", 1]],
    filter: "plant"
  },
  units: {
    title: "Generation units", group: "Assets",
    rows: () => DB.generation_unit.map(u => ({ ID: u.unit_id, serial_no: u.serial_no, plant: plants[u.plant_id].plant_name, unit_type: label(u.unit_type), rated_kw: u.rated_kw, install_date: u.install_date, status: u.status, _plant: u.plant_id })),
    cols: [["ID", "ID", "num"], ["serial_no", "Serial no."], ["plant", "Plant"], ["unit_type", "Type"], ["rated_kw", "Rated (kW)", "num", 0], ["install_date", "Installed", "date"], ["status", "Status", "badge"]],
    filter: "plant"
  },
  maintenance: {
    title: "Maintenance", group: "Assets",
    rows: () => DB.maintenance.map(m => {
      const u = units[m.unit_id];
      return {
        ID: m.maintenance_id, unit: u.serial_no, plant: plants[u.plant_id].plant_name, maint_type: m.maint_type,
        start_date: m.start_date, end_date: m.end_date, state: m.end_date ? "Completed" : "In progress",
        cost: m.cost, staff_hours: staffHours[m.maintenance_id] || 0, _plant: u.plant_id
      };
    }),
    cols: [["ID", "ID", "num"], ["unit", "Unit"], ["plant", "Plant"], ["maint_type", "Type", "badge"], ["start_date", "Start", "date"], ["end_date", "End", "date"], ["state", "State", "badge"], ["cost", "Cost", "money"], ["staff_hours", "Staff hours", "num", 0]],
    filter: "plant"
  },
  employees: {
    title: "Employees", group: "People",
    rows: () => DB.employee.map(e => ({ ID: e.employee_id, name: `${e.first_name} ${e.last_name}`, position: e.position, hire_date: e.hire_date, salary: e.salary, plant: plants[e.plant_id].plant_name, supervisor: empName(e.supervisor_id), _plant: e.plant_id })),
    cols: [["ID", "ID", "num"], ["name", "Name"], ["position", "Position"], ["hire_date", "Hired", "date"], ["salary", "Salary", "money"], ["plant", "Plant"], ["supervisor", "Supervisor"]],
    filter: "plant"
  },
  customers: {
    title: "Customers", group: "Sales",
    rows: () => DB.customer.map(c => ({ ID: c.customer_id, customer_name: c.customer_name, customer_type: c.customer_type, email: c.email, city: c.city })),
    cols: [["ID", "ID", "num"], ["customer_name", "Customer"], ["customer_type", "Type", "badge"], ["email", "Email"], ["city", "City"]]
  },
  contracts: {
    title: "Contracts", group: "Sales",
    rows: () => DB.contract.map(c => ({ ID: c.contract_id, customer: customers[c.customer_id].customer_name, plant: plants[c.plant_id].plant_name, start_date: c.start_date, end_date: c.end_date || "", price: c.price_per_kwh })),
    cols: [["ID", "ID", "num"], ["customer", "Customer"], ["plant", "Plant"], ["start_date", "Start", "date"], ["end_date", "End", "date"], ["price", "Price (€/kWh)", "num", 4]]
  },
  invoices: {
    title: "Invoices", group: "Sales",
    rows: () => DB.invoice.map(i => {
      const c = contracts[i.contract_id];
      const status = i.paid_date ? "paid" : i.due_date < TODAY ? "overdue" : "pending";
      return { ID: i.invoice_id, customer: customers[c.customer_id].customer_name, plant: plants[c.plant_id].plant_name, issue_date: i.issue_date, due_date: i.due_date, paid_date: i.paid_date || "", status, kwh: i.kwh_billed, amount: i.amount };
    }),
    cols: [["ID", "ID", "num"], ["customer", "Customer"], ["plant", "Plant"], ["issue_date", "Issued", "date"], ["due_date", "Due", "date"], ["paid_date", "Paid", "date"], ["status", "Status", "badge"], ["kwh", "kWh billed", "num", 0], ["amount", "Amount", "money"]]
  },
  types: {
    title: "Energy types", group: "Reference",
    rows: () => DB.energy_type.map(t => ({ ID: t.type_id, type_name: t.type_name, co2: t.co2_saved_kg_per_mwh, plants: DB.power_plant.filter(p => p.type_id === t.type_id).length })),
    cols: [["ID", "ID", "num"], ["type_name", "Type", "type"], ["co2", "CO₂ saved (kg/MWh)", "num", 0], ["plants", "Plants", "num"]]
  }
};

/* =========================================================
   Charts (tiny SVG helpers, no libraries)
   ========================================================= */
const tip = $("#tooltip");
function showTip(e, html) {
  tip.innerHTML = html; tip.classList.add("show");
  const w = tip.offsetWidth, h = tip.offsetHeight;
  tip.style.left = Math.min(e.clientX + 14, innerWidth - w - 8) + "px";
  tip.style.top = Math.max(e.clientY - h - 10, 8) + "px";
}
const hideTip = () => tip.classList.remove("show");
document.addEventListener("mouseover", e => { const t = e.target.closest("[data-tip]"); if (t) showTip(e, t.dataset.tip); });
document.addEventListener("mousemove", e => { if (e.target.closest("[data-tip]")) showTip(e, e.target.closest("[data-tip]").dataset.tip); });
document.addEventListener("mouseout", e => { if (e.target.closest("[data-tip]")) hideTip(); });

function niceMax(v) {
  if (v <= 0) return 1;
  const p = Math.pow(10, Math.floor(Math.log10(v))), f = v / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 5 ? 5 : 10) * p;
}

function lineChart({ labels, series, unit }, W = 640) {
  const H = Math.round(Math.min(300, Math.max(200, W * .38))), L = 48, R = 10, T = 10, B = 28;
  const max = niceMax(Math.max(...series.flatMap(s => s.values), 1));
  const x = i => L + (labels.length === 1 ? 0 : i * (W - L - R) / (labels.length - 1));
  const y = v => T + (H - T - B) * (1 - v / max);
  let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Line chart of daily production">`;
  for (let k = 0; k <= 4; k++) {
    const v = max * k / 4;
    svg += `<line class="grid-line" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${nf(v)}</text>`;
  }
  const step = Math.ceil(labels.length / 6);
  labels.forEach((d, i) => { if (i % step === 0) svg += `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">${new Date(d + "T00:00:00").toLocaleDateString("en-GB", { day: "numeric", month: "short" })}</text>`; });
  series.forEach(s => {
    svg += `<polyline fill="none" stroke-width="2" stroke-linejoin="round" style="stroke:${s.color}" points="${s.values.map((v, i) => `${x(i)},${y(v)}`).join(" ")}"/>`;
  });
  const cw = (W - L - R) / Math.max(labels.length - 1, 1);
  labels.forEach((d, i) => {
    const html = `<strong>${fmtDate(d)}</strong>` + series.map(s => `<br><span class="dot" style="background:${s.color}"></span>${esc(s.name)}: ${nf(s.values[i], 1)} ${unit}`).join("");
    svg += `<rect class="hit" x="${x(i) - cw / 2}" y="${T}" width="${cw}" height="${H - T - B}" data-tip='${html.replace(/'/g, "&#39;")}'/>`;
  });
  svg += "</svg>";
  const legend = series.length > 1 ? `<div class="legend">${series.map(s => `<span><span class="dot" style="background:${s.color}"></span>${esc(s.name)}</span>`).join("")}</div>` : "";
  return svg + legend;
}

function barChart(items, unit = "", digits = 0, W = 440) {
  const max = niceMax(Math.max(...items.map(i => i.value), 1));
  const rowH = 30, L = Math.min(120, Math.round(W * .3)), R = 64, H = items.length * rowH + 4;
  let svg = `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img">`;
  items.forEach((it, n) => {
    const y = n * rowH + 4, w = (W - L - R) * it.value / max;
    const tipHtml = `<strong>${esc(it.label)}</strong><br>${nf(it.value, digits)} ${unit}`;
    svg += `<text x="${L - 10}" y="${y + 17}" text-anchor="end" style="fill:var(--text)">${esc(it.label)}</text>
      <rect x="${L}" y="${y + 3}" width="${Math.max(w, 2)}" height="18" rx="4" style="fill:${it.color};opacity:${it.dim ? .3 : 1}" data-tip='${tipHtml.replace(/'/g, "&#39;")}'/>
      <text x="${L + w + 8}" y="${y + 17}">${nf(it.value, digits)}</text>`;
  });
  return svg + "</svg>";
}

/* =========================================================
   Views
   ========================================================= */
const state = { plant: "all", sort: {}, search: {}, filter: {} };

/* Charts are drawn at the real pixel width of their card so text stays readable. */
let pending = [];
function host(fn) { pending.push(fn); return `<div class="chart-host" data-i="${pending.length - 1}"></div>`; }
function drawCharts() {
  document.querySelectorAll(".chart-host").forEach(h => {
    const w = Math.floor(h.clientWidth);
    if (w > 0) h.innerHTML = pending[h.dataset.i](w);
  });
}

function dashboard() {
  const sel = state.plant === "all" ? null : Number(state.plant);
  const ids = DB.power_plant.map(p => p.plant_id).filter(id => !sel || id === sel);
  const inSel = id => ids.includes(id);

  const rows = prod.filter(r => inSel(r.plant_id));
  const totalKwh = rows.reduce((s, r) => s + r.kwh_produced, 0);
  const co2 = rows.reduce((s, r) => s + co2Kg(r.plant_id, r.kwh_produced), 0);
  const capMw = ids.reduce((s, id) => s + plants[id].capacity_mw, 0);
  const capacityFactor = totalKwh / (capMw * 1000 * 24 * dates.length) * 100;
  const faulty = DB.generation_unit.filter(u => inSel(u.plant_id) && u.status === "faulty").length;
  const openMaint = DB.maintenance.filter(m => inSel(units[m.unit_id].plant_id) && !m.end_date).length;
  const maintCost = DB.maintenance.filter(m => inSel(units[m.unit_id].plant_id)).reduce((s, m) => s + m.cost, 0);

  const kpi = (l, v, u = "", note = "") => `<div class="card kpi"><div class="label">${l}</div><div class="value">${v}<small>${u}</small></div><div class="note">${note}</div></div>`;

  // production over time
  let series;
  if (sel) {
    series = [{ name: plants[sel].plant_name, color: plantColor(sel), values: dates.map(d => (rows.find(r => r.log_date === d)?.kwh_produced || 0) / 1000) }];
  } else {
    series = DB.energy_type.map(t => ({
      name: t.type_name, color: TYPE_COLOR[t.type_name],
      values: dates.map(d => prod.filter(r => r.log_date === d && plants[r.plant_id].type_id === t.type_id).reduce((s, r) => s + r.kwh_produced, 0) / 1000)
    }));
  }

  const byPlant = DB.power_plant.map(p => ({ label: p.plant_name, value: (kwhByPlant[p.plant_id] || 0) / 1000, color: plantColor(p.plant_id), dim: sel && p.plant_id !== sel }));
  const capByType = DB.energy_type.map(t => ({ label: t.type_name, value: DB.power_plant.filter(p => p.type_id === t.type_id).reduce((s, p) => s + p.capacity_mw, 0), color: TYPE_COLOR[t.type_name] }));
  const costByType = ["preventive", "inspection", "corrective"].map(mt => ({
    label: label(mt), color: mt === "corrective" ? "var(--bad)" : mt === "inspection" ? "var(--warn)" : "var(--good)",
    value: DB.maintenance.filter(m => m.maint_type === mt && inSel(units[m.unit_id].plant_id)).reduce((s, m) => s + m.cost, 0)
  }));

  const opts = `<option value="all">All plants</option>` + DB.power_plant.map(p => `<option value="${p.plant_id}" ${sel === p.plant_id ? "selected" : ""}>${esc(p.plant_name)}</option>`).join("");
  const period = `${fmtDate(dates[0])} – ${fmtDate(dates.at(-1))}`;

  return `
    <div class="toolbar">
      <label>Plant <select id="plantSel">${opts}</select></label>
      <span class="muted">Production period: ${period}</span>
    </div>
    <div class="grid kpis">
      ${kpi("Installed capacity", nf(capMw, 1), "MW", `${ids.length} plant${ids.length > 1 ? "s" : ""}`)}
      ${kpi("Energy produced", nf(totalKwh / 1000, 0), "MWh", `${dates.length} days logged`)}
      ${kpi("Capacity factor", nf(capacityFactor, 1), "%", "of theoretical maximum")}
      ${kpi("CO₂ avoided", nf(co2 / 1000, 1), "t", "based on energy-type factors")}
      ${kpi("Faulty units", faulty, "", `${openMaint} maintenance job${openMaint === 1 ? "" : "s"} in progress`)}
      ${kpi("Maintenance cost", money(maintCost).replace(".00", ""), "", "all recorded jobs")}
    </div>
    <div class="grid cols-2">
      <section class="card" style="grid-column: 1 / -1">
        <h2>Daily production</h2><div class="sub">MWh per day${sel ? "" : ", by energy type"}</div>
        ${host(w => lineChart({ labels: dates, series, unit: "MWh" }, w))}
      </section>
    </div>
    <div class="grid cols-2">
      <section class="card"><h2>Energy produced by plant</h2><div class="sub">MWh over the logged period</div>${host(w => barChart(byPlant, "MWh", 0, w))}</section>
      <section class="card"><h2>Installed capacity by type</h2><div class="sub">MW</div>${host(w => barChart(capByType, "MW", 1, w))}</section>
      <section class="card"><h2>Maintenance cost by type</h2><div class="sub">€${sel ? ` · ${esc(plants[sel].plant_name)}` : ""}</div>${host(w => barChart(costByType, "€", 0, w))}</section>
      <section class="card"><h2>Units by status</h2><div class="sub">${sel ? esc(plants[sel].plant_name) : "All plants"}</div>${host(w => unitStatus(ids, w))}</section>
    </div>`;
}

function unitStatus(ids, w) {
  const list = DB.generation_unit.filter(u => ids.includes(u.plant_id));
  const counts = {};
  list.forEach(u => counts[u.status] = (counts[u.status] || 0) + 1);
  return barChart(Object.entries(counts).map(([k, v]) => ({ label: label(k), value: v, color: k === "operational" ? "var(--good)" : "var(--bad)" })), "units", 0, w);
}

function tableView(key) {
  const def = TABLES[key];
  const all = def.rows();
  const sort = state.sort[key] || { col: null, dir: 1 };
  const q = (state.search[key] || "").toLowerCase();
  const pf = state.filter[key] || "all";

  let rows = all.filter(r => (pf === "all" || String(r._plant) === pf) &&
    (!q || def.cols.some(([k]) => String(r[k] ?? "").toLowerCase().includes(q))));
  if (sort.col) {
    const t = def.cols.find(c => c[0] === sort.col)[2];
    rows = [...rows].sort((a, b) => {
      const x = a[sort.col], y = b[sort.col];
      if (x === y) return 0;
      if (x === "" || x == null) return 1;
      if (y === "" || y == null) return -1;
      return (typeof x === "number" ? x - y : String(x).localeCompare(String(y))) * sort.dir;
    });
  }

  const cell = (r, [k, , type, d]) => {
    const v = r[k];
    if (v === "" || v == null) return `<td class="${type === "num" || type === "money" ? "num" : ""}">${type === "date" || type === "money" ? "–" : ""}</td>`;
    switch (type) {
      case "num": return `<td class="num">${nf(v, d ?? 0)}</td>`;
      case "money": return `<td class="num">${money(v)}</td>`;
      case "date": return `<td>${fmtDate(v)}</td>`;
      case "badge": return `<td>${badge(v)}</td>`;
      case "type": return `<td><span class="dot" style="background:${TYPE_COLOR[v] || "var(--muted)"}"></span>${esc(v)}</td>`;
      default: return `<td>${esc(v)}</td>`;
    }
  };

  const head = def.cols.map(([k, l, t]) => {
    const arrow = sort.col === k ? (sort.dir === 1 ? "▲" : "▼") : "";
    return `<th data-col="${k}" class="${t === "num" || t === "money" ? "num" : ""}">${esc(l)}<span class="arrow">${arrow}</span></th>`;
  }).join("");

  const body = rows.map(r => `<tr class="${key === "plants" ? "clickable" : ""}" ${r._plant ? `data-plant="${r._plant}"` : ""}>${def.cols.map(c => cell(r, c)).join("")}</tr>`).join("");

  const plantFilter = def.filter === "plant"
    ? `<select id="tblPlant"><option value="all">All plants</option>${DB.power_plant.map(p => `<option value="${p.plant_id}" ${pf === String(p.plant_id) ? "selected" : ""}>${esc(p.plant_name)}</option>`).join("")}</select>` : "";

  return `
    <div class="toolbar">
      <input type="search" id="tblSearch" placeholder="Search ${def.title.toLowerCase()}…" value="${esc(state.search[key] || "")}" aria-label="Search">
      ${plantFilter}
      <button class="btn" id="csvBtn">Export CSV</button>
    </div>
    <div class="table-wrap"><table><thead><tr>${head}</tr></thead><tbody>${body || ""}</tbody></table>
      ${rows.length ? "" : `<div class="empty">No matching rows.</div>`}
    </div>
    <div class="table-meta">${rows.length} of ${all.length} rows${def.hint ? " · " + def.hint : ""}</div>`;
}

/* =========================================================
   Router / events
   ========================================================= */
function buildNav() {
  const groups = {};
  Object.entries(TABLES).forEach(([k, d]) => (groups[d.group] ||= []).push([k, d]));
  let html = `<button class="nav-link" data-route="dashboard">Dashboard</button>`;
  Object.entries(groups).forEach(([g, items]) => {
    html += `<div class="nav-group">${g}</div>` + items.map(([k, d]) =>
      `<button class="nav-link" data-route="${k}">${d.title}<span class="count">${d.rows().length}</span></button>`).join("");
  });
  $("#nav").innerHTML = html;
}

let current = "dashboard";
function render() {
  current = location.hash.replace(/^#\/?/, "") || "dashboard";
  if (current !== "dashboard" && !TABLES[current]) current = "dashboard";
  $("#pageTitle").textContent = current === "dashboard" ? "Dashboard" : TABLES[current].title;
  document.querySelectorAll(".nav-link").forEach(b => b.classList.toggle("active", b.dataset.route === current));
  pending = [];
  $("#view").innerHTML = current === "dashboard" ? dashboard() : tableView(current);
  drawCharts();
  $("#sidebar").classList.remove("open");
  hideTip();
}

$("#nav").addEventListener("click", e => {
  const b = e.target.closest("[data-route]");
  if (b) location.hash = "#/" + b.dataset.route;
});
$("#menuBtn").addEventListener("click", () => $("#sidebar").classList.toggle("open"));
window.addEventListener("hashchange", () => { render(); scrollTo(0, 0); });

$("#view").addEventListener("change", e => {
  if (e.target.id === "plantSel") { state.plant = e.target.value; render(); }
  if (e.target.id === "tblPlant") { state.filter[current] = e.target.value; render(); }
});
$("#view").addEventListener("input", e => {
  if (e.target.id === "tblSearch") {
    state.search[current] = e.target.value;
    const pos = e.target.selectionStart;
    render();
    const el = $("#tblSearch"); el.focus(); el.setSelectionRange(pos, pos);
  }
});
$("#view").addEventListener("click", e => {
  const th = e.target.closest("th[data-col]");
  if (th) {
    const s = state.sort[current] || { col: null, dir: 1 };
    state.sort[current] = s.col === th.dataset.col ? { col: s.col, dir: -s.dir } : { col: th.dataset.col, dir: 1 };
    render(); return;
  }
  const tr = e.target.closest("tr.clickable");
  if (tr && current === "plants") { state.plant = tr.dataset.plant; location.hash = "#/dashboard"; return; }
  if (e.target.id === "csvBtn") exportCsv();
});

function exportCsv() {
  const def = TABLES[current];
  const q = (state.search[current] || "").toLowerCase(), pf = state.filter[current] || "all";
  const rows = def.rows().filter(r => (pf === "all" || String(r._plant) === pf) && (!q || def.cols.some(([k]) => String(r[k] ?? "").toLowerCase().includes(q))));
  const cell = v => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [def.cols.map(c => cell(c[1])).join(",")].concat(rows.map(r => def.cols.map(c => cell(r[c[0]])).join(","))).join("\n");
  const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([csv], { type: "text/csv" })), download: current + ".csv" });
  a.click(); URL.revokeObjectURL(a.href);
}

let rz; new ResizeObserver(() => { clearTimeout(rz); rz = setTimeout(drawCharts, 80); }).observe($("#view"));

$("#rangeLabel").innerHTML = `<span class="badge ${"good"}" title="${esc(window.DB_ERROR || "")}">${esc(window.DB_SOURCE)}</span> ${fmtDate(dates[0])} – ${fmtDate(dates.at(-1))}`;
buildNav();
render();
