"use strict";
/* Manage screens: insert / update / delete for every table the user's group may write,
   the 15 report queries, and the calls to the PL/pgSQL procedures. All data comes from /api. */

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const label = s => String(s ?? "").replace(/_/g, " ").replace(/^./, c => c.toUpperCase());

let META, lookups = {}, state = { table: null, rows: [], search: "", sort: null };

async function api(url, opts = {}) {
  const r = await fetch(url, {
    method: opts.method || "GET",
    headers: { "Content-Type": "application/json" },
    body: opts.body ? JSON.stringify(opts.body) : undefined
  });
  if (r.status === 401) { location.href = "/login.html"; throw new Error("Please log in."); }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.error || r.statusText);
  return data;
}

/* ---------- start ---------- */
(async function init() {
  META = await api("/api/meta");
  $("#who").textContent = `${META.user.username} (${META.user.group})`;
  if (["admin", "manager"].includes(META.user.group)) $("#dashLink").hidden = false;
  $("#logout").onclick = async () => { await api("/api/logout", { method: "POST" }).catch(() => {}); location.href = "/login.html"; };
  $("#menuBtn").onclick = () => $("#sidebar").classList.toggle("open");
  buildNav();
  window.addEventListener("hashchange", route);
  route();
})().catch(e => { $("#view").innerHTML = `<div class="notice bad">${esc(e.message)}</div>`; });

function buildNav() {
  const groups = {};
  for (const [name, t] of Object.entries(META.tables)) (groups[t.group] ||= []).push([name, t]);
  let html = "";
  for (const [g, items] of Object.entries(groups))
    html += `<div class="nav-group">${esc(g)}</div>` + items.map(([n, t]) =>
      `<button class="nav-link" data-route="t/${n}">${esc(t.title)}${t.canWrite ? "" : '<span class="count">read</span>'}</button>`).join("");
  if (META.reports || META.actions) html += `<div class="nav-group">Analysis</div>`;
  if (META.reports) html += `<button class="nav-link" data-route="reports">Reports (SQL queries)</button>`;
  if (META.actions) html += `<button class="nav-link" data-route="actions">Billing actions (PL/pgSQL)</button>`;
  $("#nav").innerHTML = html;
  $("#nav").onclick = e => { const b = e.target.closest("[data-route]"); if (b) { location.hash = "#/" + b.dataset.route; $("#sidebar").classList.remove("open"); } };
}

function route() {
  const first = Object.keys(META.tables)[0];
  const h = location.hash.replace(/^#\//, "") || (first ? "t/" + first : "reports");
  document.querySelectorAll(".nav-link").forEach(b => b.classList.toggle("active", b.dataset.route === h));
  if (h.startsWith("t/") && META.tables[h.slice(2)]) return tableScreen(h.slice(2));
  if (h === "reports" && META.reports) return reportsScreen();
  if (h === "actions" && META.actions) return actionsScreen();
  $("#view").innerHTML = `<div class="notice bad">Page not available for your user group.</div>`;
}

/* ---------- foreign-key labels ---------- */
async function getLookup(name) {
  if (!lookups[name]) {
    try { lookups[name] = await api("/api/lookup/" + name); } catch { lookups[name] = null; }   // not allowed -> show raw ids
  }
  return lookups[name];
}
const labelOf = (name, id) => {
  const l = lookups[name]; if (!l || id == null) return id ?? "";
  const hit = l.find(x => String(x.id) === String(id)); return hit ? hit.label : id;
};

function cell(col, v) {
  if (v == null || v === "") return "";
  if (col.type === "select" && col.ref) return esc(labelOf(col.ref, v));
  if (col.type === "bool") return v ? "Yes" : "No";
  if (col.type === "number") return esc(Number(v).toLocaleString("en-US", { maximumFractionDigits: 4 }));
  if (typeof v === "string" && /^\d{4}-\d\d-\d\dT/.test(v)) return esc(v.slice(0, 16).replace("T", " "));
  return esc(col.options ? label(v) : v);
}

/* ---------- generic table screen ---------- */
async function tableScreen(name) {
  const t = META.tables[name];
  state = { table: name, rows: [], search: state.table === name ? state.search : "", sort: null };
  $("#pageTitle").textContent = t.title;
  $("#view").innerHTML = `<div class="muted">Loading…</div>`;
  try {
    const refs = [...new Set(t.cols.filter(c => c.ref).map(c => c.ref))];
    await Promise.all(refs.map(getLookup));
    state.rows = await api("/api/t/" + name);
  } catch (e) { $("#view").innerHTML = `<div class="notice bad">${esc(e.message)}</div>`; return; }
  drawTable();
}

function drawTable() {
  const t = META.tables[state.table], q = state.search.toLowerCase();
  let rows = state.rows.filter(r => !q || t.cols.some(c => String(c.ref ? labelOf(c.ref, r[c.name]) : r[c.name] ?? "").toLowerCase().includes(q)));
  if (state.sort) rows = [...rows].sort((a, b) => {
    const x = a[state.sort.col], y = b[state.sort.col];
    if (x == null) return 1; if (y == null) return -1;
    return (typeof x === "number" ? x - y : String(x).localeCompare(String(y))) * state.sort.dir;
  });
  const cols = t.cols.filter(c => c.type !== "password");
  $("#view").innerHTML = `
    <div id="msg"></div>
    <div class="toolbar">
      <input type="search" id="search" placeholder="Search ${esc(t.title.toLowerCase())}…" value="${esc(state.search)}" aria-label="Search">
      <span class="spacer"></span>
      ${t.canWrite ? `<button class="btn primary" id="add">+ Add</button>` : `<span class="muted small">Read-only for your user group</span>`}
    </div>
    <div class="table-wrap"><table>
      <thead><tr>${cols.map(c => `<th data-col="${c.name}" class="${c.type === "number" ? "num" : ""}">${esc(c.label)}${state.sort?.col === c.name ? `<span class="arrow">${state.sort.dir > 0 ? "▲" : "▼"}</span>` : ""}</th>`).join("")}${t.canWrite ? '<th class="actions"></th>' : ""}</tr></thead>
      <tbody>${rows.length ? rows.map((r, i) => `<tr>${cols.map(c => `<td class="${c.type === "number" ? "num" : ""}">${cell(c, r[c.name])}</td>`).join("")}${t.canWrite ? `<td class="actions" data-i="${state.rows.indexOf(r)}"><button class="btn small" data-act="edit">Edit</button><button class="btn small danger" data-act="del">Delete</button></td>` : ""}</tr>`).join("") : `<tr><td class="empty" colspan="${cols.length + 1}">No rows</td></tr>`}</tbody>
    </table></div>
    <div class="table-meta">${rows.length} of ${state.rows.length} rows</div>`;

  $("#search").oninput = e => { state.search = e.target.value; const pos = e.target.selectionStart; drawTable(); const s = $("#search"); s.focus(); s.setSelectionRange(pos, pos); };
  $("thead").onclick = e => { const th = e.target.closest("th[data-col]"); if (!th) return; const c = th.dataset.col; state.sort = state.sort?.col === c ? { col: c, dir: -state.sort.dir } : { col: c, dir: 1 }; drawTable(); };
  if (t.canWrite) {
    $("#add").onclick = () => openForm(null);
    $("tbody").onclick = e => {
      const b = e.target.closest("button[data-act]"); if (!b) return;
      const row = state.rows[Number(b.closest("td").dataset.i)];
      b.dataset.act === "edit" ? openForm(row) : removeRow(row);
    };
  }
}

const pkOf = (t, row) => Object.fromEntries(t.pk.map(k => [k, row[k]]));
const flash = (text, bad) => { const m = $("#msg"); if (m) m.innerHTML = `<div class="notice ${bad ? "bad" : ""}">${esc(text)}</div>`; };

async function removeRow(row) {
  const t = META.tables[state.table];
  if (!confirm(`Delete this row from "${t.title}"?`)) return;
  try {
    await api("/api/t/" + state.table, { method: "DELETE", body: { pk: pkOf(t, row) } });
    state.rows = await api("/api/t/" + state.table); drawTable(); flash("Row deleted.");
  } catch (e) { flash(e.message, true); }
}

/* ---------- add / edit dialog ---------- */
function openForm(row) {
  const t = META.tables[state.table], editing = !!row;
  $("#dlgTitle").textContent = (editing ? "Edit" : "Add") + " · " + t.title;
  const fields = t.cols.filter(c => !(c.readonly));
  $("#dlgFields").innerHTML = fields.map(c => {
    const isPk = t.pk.includes(c.name), disabled = editing && isPk, v = row ? row[c.name] : "";
    const req = c.required || (c.requiredOnInsert && !editing);
    let input;
    if (c.type === "select") {
      const opts = c.ref ? (lookups[c.ref] || []).map(o => [o.id, o.label]) : (c.options || []).map(o => [o, label(o)]);
      input = `<select name="${c.name}" ${disabled ? "disabled" : ""}><option value="">${req ? "— choose —" : "— none —"}</option>${opts.map(([val, lab]) => `<option value="${esc(val)}" ${String(v) === String(val) ? "selected" : ""}>${esc(lab)}</option>`).join("")}</select>`;
    } else if (c.type === "bool") {
      const cur = row ? !!v : true;
      input = `<select name="${c.name}"><option value="true" ${cur ? "selected" : ""}>Yes</option><option value="false" ${!cur ? "selected" : ""}>No</option></select>`;
    } else {
      const type = { number: "number", date: "date", password: "password" }[c.type] || "text";
      input = `<input name="${c.name}" type="${type}" ${c.type === "number" ? 'step="any"' : ""} value="${c.type === "password" ? "" : esc(v ?? "")}" ${disabled ? "disabled" : ""} ${c.type === "password" ? 'autocomplete="new-password"' : ""}>`;
    }
    return `<label><span class="${req ? "req" : ""}">${esc(c.label)}</span>${input}</label>`;
  }).join("");
  $("#dlgError").hidden = true;
  const dlg = $("#dlg");
  $("#dlgCancel").onclick = () => dlg.close();
  $("#dlgForm").onsubmit = async e => {
    e.preventDefault();
    const values = {};
    for (const c of fields) {
      const el = $(`[name="${c.name}"]`, dlg); if (!el || el.disabled) continue;
      values[c.name] = el.value;
    }
    try {
      if (editing) await api("/api/t/" + state.table, { method: "PUT", body: { pk: pkOf(t, row), values } });
      else await api("/api/t/" + state.table, { method: "POST", body: { values } });
      dlg.close();
      state.rows = await api("/api/t/" + state.table); drawTable(); flash(editing ? "Row updated." : "Row added.");
    } catch (ex) { $("#dlgError").textContent = ex.message; $("#dlgError").hidden = false; }
  };
  dlg.showModal();
}

/* ---------- reports: the SQL files in queries/ ---------- */
async function reportsScreen() {
  $("#pageTitle").textContent = "Reports";
  $("#view").innerHTML = `<div class="muted">Loading…</div>`;
  let list;
  try { list = await api("/api/reports"); } catch (e) { $("#view").innerHTML = `<div class="notice bad">${esc(e.message)}</div>`; return; }
  $("#view").innerHTML = `
    <p class="muted">Each report is one of the SQL queries in <code>queries/</code>, run live against the database (read-only).</p>
    <div class="report-list">${list.map(r => `<button class="btn" data-id="${r.id}" title="${esc(r.title)}">${r.id}</button>`).join("")}</div>
    <div id="report"><div class="empty">Choose a report above.</div></div>`;
  $(".report-list").onclick = async e => {
    const b = e.target.closest("button[data-id]"); if (!b) return;
    document.querySelectorAll(".report-list .btn").forEach(x => x.classList.toggle("active", x === b));
    $("#report").innerHTML = `<div class="muted">Running…</div>`;
    try {
      const r = await api("/api/reports/" + b.dataset.id);
      $("#report").innerHTML = `<div class="card"><h2>${esc(r.id)} · ${esc(r.title)}</h2><div class="sub">${r.rows.length} rows</div>
        ${resultTable(r.columns, r.rows)}
        <details><summary>Show SQL</summary><pre class="sql">${esc(r.sql)}</pre></details></div>`;
    } catch (ex) { $("#report").innerHTML = `<div class="notice bad">${esc(ex.message)}</div>`; }
  };
}

function resultTable(columns, rows) {
  if (!rows.length) return `<div class="empty">No rows</div>`;
  const fmt = v => v == null ? "" : typeof v === "number" ? v.toLocaleString("en-US", { maximumFractionDigits: 4 }) : String(v);
  return `<div class="table-wrap"><table><thead><tr>${columns.map(c => `<th>${esc(label(c))}</th>`).join("")}</tr></thead>
    <tbody>${rows.map(r => `<tr>${columns.map(c => `<td class="${typeof r[c] === "number" ? "num" : ""}">${esc(fmt(r[c]))}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`;
}

/* ---------- actions that call the PL/pgSQL procedures and functions ---------- */
async function actionsScreen() {
  $("#pageTitle").textContent = "Billing actions";
  $("#view").innerHTML = `<div class="muted">Loading…</div>`;
  let contracts, plants, invoices;
  try {
    [contracts, plants, invoices] = await Promise.all([api("/api/lookup/contract"), api("/api/lookup/power_plant"), api("/api/t/invoice")]);
  } catch (e) { $("#view").innerHTML = `<div class="notice bad">${esc(e.message)}</div>`; return; }
  const opts = list => list.map(o => `<option value="${esc(o.id)}">${esc(o.label)}</option>`).join("");
  const unpaid = invoices.filter(i => !i.paid_date);
  $("#view").innerHTML = `
    <div id="msg"></div>
    <div class="cards">
      <section class="card"><h2>Create invoice</h2><div class="sub">Procedure <code>create_invoice</code>: amount = kWh × contract price</div>
        <form id="fCreate"><label>Contract<select name="contract_id" required>${opts(contracts)}</select></label>
          <label>kWh billed<input name="kwh" type="number" step="any" min="0" required></label>
          <label>Days until due<input name="due_days" type="number" value="30" min="0"></label>
          <button class="btn primary">Create invoice</button></form></section>

      <section class="card"><h2>Mark invoice as paid</h2><div class="sub">Procedure <code>mark_invoice_paid</code></div>
        <form id="fPaid"><label>Unpaid invoice<select name="invoice_id" required>${unpaid.length ? unpaid.map(i => `<option value="${i.invoice_id}">#${i.invoice_id} · contract ${i.contract_id} · ${i.amount} (due ${i.due_date})</option>`).join("") : '<option value="">No unpaid invoices</option>'}</select></label>
          <label>Paid date (empty = today)<input name="paid_date" type="date"></label>
          <button class="btn primary">Mark as paid</button></form></section>

      <section class="card"><h2>CO₂ avoided</h2><div class="sub">Function <code>plant_co2_saved_tonnes</code></div>
        <form id="fCo2"><label>Plant<select name="plant_id" required>${opts(plants)}</select></label>
          <label>From<input name="from" type="date" value="2026-11-15" required></label>
          <label>To<input name="to" type="date" value="2026-12-14" required></label>
          <button class="btn primary">Calculate</button></form><p id="co2out"></p></section>

      <section class="card"><h2>Overdue invoices</h2><div class="sub">Function <code>get_overdue_invoices</code></div>
        <button class="btn primary" id="bOverdue">Show overdue invoices</button></section>
    </div>
    <div id="overdue"></div>`;

  const body = f => Object.fromEntries(new FormData(f));
  $("#fCreate").onsubmit = async e => { e.preventDefault();
    try { const r = await api("/api/proc/create-invoice", { method: "POST", body: body(e.target) }); await actionsScreen(); flash(`${r.message} Amount: ${r.invoice.amount}`); }
    catch (ex) { flash(ex.message, true); } };
  $("#fPaid").onsubmit = async e => { e.preventDefault();
    try { const r = await api("/api/proc/mark-paid", { method: "POST", body: body(e.target) }); await actionsScreen(); flash(r.message); }
    catch (ex) { flash(ex.message, true); } };
  $("#fCo2").onsubmit = async e => { e.preventDefault(); const b = body(e.target);
    try { const r = await api(`/api/proc/co2?plant_id=${b.plant_id}&from=${b.from}&to=${b.to}`); $("#co2out").innerHTML = `<strong>${esc(r.tonnes)}</strong> tonnes CO₂ avoided`; }
    catch (ex) { flash(ex.message, true); } };
  $("#bOverdue").onclick = async () => {
    try { const r = await api("/api/proc/overdue"); $("#overdue").innerHTML = `<div class="card"><h2>Overdue invoices</h2><div class="sub">${r.length} found</div>${resultTable(["invoice_id", "customer_name", "due_date", "amount", "days_overdue"], r)}</div>`; }
    catch (ex) { flash(ex.message, true); } };
}
