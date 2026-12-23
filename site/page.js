"use strict";
const $ = (q, r = document) => r.querySelector(q), S = structuredClone(DATA.snap);
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const nice = (s) => { s = String(s ?? "").replace(/_/g, " "); return s ? s[0].toUpperCase() + s.slice(1) : "–"; };
const same = (a, b) => { const n = (s) => s.split(/[,(]/)[0].trim().toLowerCase().replace(/\s+/g, " "); return n(a) === n(b); };
const crit = S.criteria, level = (n) => (n <= crit.low_max ? "low" : n <= crit.medium_max ? "medium" : n <= crit.high_max ? "high" : "critical");
const LV = { low: "ok", medium: "warn", high: "bad", critical: "bad" };
const tag = (t, c = "") => `<span class="tag ${c}">${esc(nice(t))}</span>`;
const CEO = S.org.top_management, LEAD = S.org.aims_manager;

// Working state, flattened from the real demo records.
const systems = S.systems.map((d) => ({ ...d.system, resources: d.resources, ia: d.impact_assessment.state }));
const ias = S.assessments.map((a) => ({ ...a.assessment, impacts: a.impacts }));
const risks = S.risks.map((r) => ({ ...r.risk, treatments: r.treatments }));
const gap = S.gap, soa = { ...S.soa.soa, entries: S.soa.entries };
const findings = S.findings, audits = S.audits.map((a) => a.audit), evidence = S.evidence, acceptances = S.acceptances;
const plus = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const next = (prefix, rows) => `${prefix}-${String(Math.max(0, ...rows.map((x) => +x.id.split("-")[1])) + 1).padStart(3, "0")}`;
const sysNames = () => Object.fromEntries(systems.map((x) => [x.id, x.name]));
const review = { done: false, text: {} };
const REVIEW = { previous_actions: "Status of previous actions", context_changes: "Changes in external and internal issues", interested_party_changes: "Changes in interested parties' needs", nonconformities: "Nonconformities and corrective actions", monitoring_results: "Monitoring and measurement results", audit_results: "Audit results", improvement_opportunities: "Improvement opportunities", improvement_decision: "Decision: improvements", aims_change_decision: "Decision: changes to the AIMS" };
const ui = { view: "ready", sys: "SYS-001", iaSys: "SYS-002", risk: "RISK-001", area: "4", soaArea: "A.2", weeks: 26, tpl: {}, find: "FND-001", ev: "EVD-002", csvKind: "risks", csv: {}, csvResult: null, res: "org/profile", fw: "eu_ai_act", fwRegion: "all", docSys: "SYS-001", owner: LEAD, q: "", role: "all", policyOk: false };

const cur = (r) => (r.residual_likelihood ? r.residual_likelihood * r.residual_severity : r.likelihood * Math.max(r.severity_organization, r.severity_individuals, r.severity_society));
const reqs = [...DATA.clauses, ...DATA.controls], title = (id) => reqs.find((x) => x.id === id)?.title ?? id;
const areaOf = (id) => (id.startsWith("A.") ? id.split(".").slice(0, 2).join(".") : id.split(".")[0]);
const CL = { 4: "Context", 5: "Leadership", 6: "Planning", 7: "Support", 8: "Operation", 9: "Evaluation", 10: "Improvement" };
const areaName = (a) => `${a} ${CL[a] ?? DATA.areas[a].title}`;

const log = (tool, msg) => { $("#log").innerHTML = `<code>${esc(tool)}</code> ${esc(msg)}`; };
/** Mirrors the server's approval step: show the exact effect, write only after a yes. */
function approve(tool, changes, commit) {
  const d = $("#dlg");
  d.innerHTML = `<h2 id="dlg-t">Approve this change?</h2><p>The assistant wants to run <code>${tool}</code>. Nothing has been written yet.</p><div class="chg">${changes.map((c) => `<div>${esc(c)}</div>`).join("")}</div>
  <div class="row" style="margin:0"><button class="b" value="y">Approve</button><button class="b alt" value="n">Decline</button></div>`;
  d.onclick = (e) => { const v = e.target.value; if (v) d.close(v); };
  d.onclose = () => { if (d.returnValue === "y") { commit(); log(tool, "Approved and written to the audit log."); render(); } else log(tool, "Declined. Nothing was written."); d.returnValue = ""; };
  d.returnValue = ""; d.showModal();
}
const head = (h, p) => `<h1>${h}</h1><p class="lead">${p}</p>`;
const opts = (o, v) => Object.entries(o).map(([k, t]) => `<option value="${esc(k)}"${k === String(v) ? " selected" : ""}>${esc(t)}</option>`).join("");

// ── Readiness ──
function checks() {
  const miss = systems.filter((s) => s.ia !== "current"), open = risks.filter((r) => r.status === "open");
  const untreated = open.filter((r) => cur(r) > crit.acceptance_threshold && !r.treatments.length);
  const nc = findings.filter((f) => f.type.endsWith("nonconformity")), noCar = nc.filter((f) => !f.corrective_actions.length);
  return [
    ["4.1–4.3", "Context, interested parties and scope recorded", true, "Organization profile set", "org"],
    ["5.2", "AI policy approved", ui.policyOk, ui.policyOk ? "Approved" : "Draft has open [TO COMPLETE] markers", "policy"],
    ["A.4.2", "AI systems and their resources inventoried", systems.every((s) => s.resources.length), `${systems.length} systems`, "inv"],
    ["6.1.4 / 8.4", "Current impact assessment for each system", !miss.length, miss.map((s) => `${s.name}: ${nice(s.ia).toLowerCase()}`).join("; ") || "All systems", "impact"],
    ["6.1.3", "Risks above the threshold have a treatment", !untreated.length, untreated.map((r) => r.id).join(", ") || "None untreated", "risk"],
    ["6.1.3", "Residual risks accepted by management", !open.length, open.map((r) => r.id).join(", ") || "All accepted", "risk"],
    ["6.1.3", "Statement of Applicability approved", soa.status === "approved", `Version ${soa.version}, ${soa.status}`, "soa"],
    ["6.2", "AI objectives set", S.objectives.length > 0, `${S.objectives.length} objective`, null],
    ["7.2", "Competence evidence verified", proven().has("7.2"), "EVD-001, checked by a second person", "evidence"],
    ["9.2", "Internal audit completed", audits.some((a) => a.status === "completed"), `${audits.filter((a) => a.status === "completed").at(-1).id}, ${audits.filter((a) => a.status === "completed").at(-1).completed_on}`, "audit"],
    ["9.3", "Management review completed", review.done, review.done ? "Completed" : "None completed", "review"],
    ["10.2", "Each nonconformity has a corrective action", !noCar.length, noCar.map((f) => f.id).join(", ") || `${nc.length} covered`, "improve"],
  ];
}
const V = {};
V.ready = () => {
  const c = checks(), ok = c.filter((x) => x[2]).length;
  return head("Run an ISO/IEC 42001 AI management system by talking to your assistant", `Explore ${esc(S.org.name)}, a hiring software company preparing for certification. Fix the open items below and watch the list change. In real use, you ask your assistant and the server does the record keeping.`) +
  `<div class="cols wide"><section class="card"><h2>Is it ready for an audit?</h2><div class="big">${ok} of ${c.length}</div><p>record checks met</p><ul class="checks">${[...c].sort((a, b) => a[2] - b[2]).map(([ref, t, good, d, v]) =>
    `<li>${tag(good ? "met" : "open", good ? "ok" : "bad")}<div><div>${t} <span class="ref">${ref}</span></div><div class="d">${esc(d)}${!good && v ? ` · <button class="link" data-go="${v}">Fix this</button>` : ""}</div></div></li>`).join("")}</ul></section>
  <div><section class="card"><h2>What you would say</h2><p>“What is still missing before a certification audit?”</p><p>“Assess how our CV ranking tool could affect applicants.”</p><p>“Which risks are above our threshold, and what are we doing about them?”</p><p>“Prepare our Statement of Applicability.”</p></section>
  <section class="card"><h2>What is in the server</h2><dl><dt>Tools</dt><dd>${DATA.tools.length}, of which ${DATA.tools.filter((t) => t.gated).length} need your approval</dd><dt>Requirements</dt><dd>${DATA.clauses.length} sub-clauses, ${DATA.controls.length} Annex A controls</dd><dt>Templates</dt><dd>${DATA.templates.length} policies, procedures, records and evidence forms</dd><dt>Storage</dt><dd>Encrypted database on your own computer</dd></dl><p style="margin-top:14px"><button class="b" data-go="start">Install it</button></p></section>
  <p class="note">These checks show whether records exist and agree. They do not judge quality or predict a certification result. This page shows 12 checks; the server runs 21.</p></div></div>`;
};

// ── Inventory ──
V.inv = () => {
  const s = systems.find((x) => x.id === ui.sys);
  return head("AI inventory", "Every AI system you build, sell or use, with what it depends on. A significant change makes its impact assessment out of date.") +
  `<section class="card scroll"><table><thead><tr><th>ID</th><th>System</th><th>Our role</th><th>Automation</th><th>Impact assessment</th></tr></thead><tbody>${systems.map((x) => `<tr class="${x.id === ui.sys ? "sel" : ""}"><td class="ref">${x.id}</td><td><button class="link" data-sys="${x.id}" data-k="${x.id}">${esc(x.name)}</button></td><td>${esc(x.org_roles.join(", "))}</td><td>${nice(x.automation_level)}</td><td>${tag(x.ia, x.ia === "current" ? "ok" : "bad")}</td></tr>`).join("")}</tbody></table></section>
  <div class="cols"><section class="card"><h2>${esc(s.name)}</h2><dl>${[["Purpose", s.intended_use], ["Foreseeable misuse", s.foreseeable_misuse], ["Human oversight", s.human_oversight], ["Affected people", s.affected_parties], ["Owner", s.owner], ["Supplier", s.supplier ?? "None"], ["Personal data", s.uses_personal_data ? "Yes" : "No"], ["Jurisdictions", s.jurisdictions.join(", ")], ["EU AI Act class", nice(s.eu_ai_act_class)]].map(([a, b]) => `<dt>${a}</dt><dd>${esc(b ?? "Not recorded")}</dd>`).join("")}</dl></section>
  <div><section class="card scroll"><h2>Resources</h2>${s.resources.length ? "" : "<p>None recorded yet.</p>"}<table><tbody>${s.resources.map((r) => `<tr><td>${tag(r.type)}</td><td><strong>${esc(r.name)}</strong><br>${esc(r.description)}</td></tr>`).join("")}</tbody></table></section>
  <section class="card"><h2>Propose a significant change</h2><label>What changes?<input id="chg" value="Replace the underlying model"></label><button class="b" data-act="change" data-k="change">Record change</button></section></div></div>`;
};

// ── Impact assessment ──
const EX = [["individuals", "Employees", "intended_use", "adverse", "Staff rely on a wrong summary in their work.", 3, 2, "Authors check every output."], ["groups", "Non-native English speakers", "intended_use", "beneficial", "Easier to write clear documents.", null, null, ""], ["society", "Public", "intended_use", "none_identified", "Internal use at small scale.", null, null, ""], ["individuals", "Job applicants", "foreseeable_misuse", "adverse", "Staff paste CVs into the tool without permission.", 2, 4, "Data loss prevention rule blocks CVs."]];
const toImpact = (a) => ({ stakeholder: a[0], affected_party: a[1], scenario: a[2], effect: a[3], description: a[4], likelihood: a[5], severity: a[6], mitigation: a[7] });
const draftOf = (id) => ias.find((i) => i.system_id === id && i.status === "draft");
function iaGate(a) {
  const has = (k, v) => a.impacts.some((i) => i[k] === v), severe = a.impacts.filter((i) => i.effect === "adverse" && i.severity >= 4 && !i.mitigation);
  return [["Entry for individuals", has("stakeholder", "individuals")], ["Entry for groups", has("stakeholder", "groups")], ["Entry for society", has("stakeholder", "society")], ["A foreseeable misuse scenario", has("scenario", "foreseeable_misuse")], ["Mitigation for every severity 4 or 5 impact", !severe.length], ["Approver is not the assessor", !!a.approver && !same(a.approver, a.assessor)]];
}
V.impact = () => {
  const s = systems.find((x) => x.id === ui.iaSys), d = draftOf(s.id), a = d ?? ias.find((i) => i.system_id === s.id && i.status === "approved");
  const rows = a?.impacts.length ? `<div class="scroll"><table><thead><tr><th>Who</th><th>Effect</th><th>Scenario</th><th>L × S</th><th>Mitigation</th></tr></thead><tbody>${a.impacts.map((i) => `<tr><td><strong>${nice(i.stakeholder)}</strong><br>${esc(i.affected_party)}</td><td>${tag(i.effect, i.effect === "adverse" ? "bad" : i.effect === "beneficial" ? "ok" : "")}<br>${esc(i.description)}</td><td>${nice(i.scenario)}</td><td>${i.severity ? `${i.likelihood} × ${i.severity}` : "–"}</td><td>${esc(i.mitigation || "–")}</td></tr>`).join("")}</tbody></table></div>` : "<p>No impacts recorded yet.</p>";
  return head("Impact assessment", "What could this system do to people and society? ISO/IEC 42001 asks for this separately from the business risk assessment. ISO/IEC 27001 has no direct equivalent.") +
  `<div class="row"><label>System<select data-bind="iaSys" data-k="iaSys">${opts(Object.fromEntries(systems.map((x) => [x.id, x.name])), s.id)}</select></label>${tag(s.ia, s.ia === "current" ? "ok" : "bad")}</div>` +
  (d ? `<div class="cols wide"><section class="card"><h2>${d.id}, draft</h2>${rows}${d.impacts.length ? "" : `<p><button class="b alt" data-act="iaExample" data-k="iaEx">Add four example impacts</button></p>`}
  <h3>Add an impact</h3><form id="impf"><div class="cols" style="gap:0 14px"><label>Who is affected<select name="stakeholder">${opts({ individuals: "Individuals", groups: "Groups", society: "Society" })}</select></label><label>Which people<input name="affected_party" required></label><label>Scenario<select name="scenario">${opts({ intended_use: "Intended use", foreseeable_misuse: "Foreseeable misuse", failure: "Failure" })}</select></label><label>Effect<select name="effect">${opts({ adverse: "Adverse", beneficial: "Beneficial", none_identified: "None identified" })}</select></label><label>Likelihood, 1 to 5<input name="likelihood" type="number" min="1" max="5" value="3" required></label><label>Severity, 1 to 5<input name="severity" type="number" min="1" max="5" value="3" required></label></div><label>What happens<textarea name="description" required></textarea></label><label>Mitigation<input name="mitigation"></label><button class="b alt">Add impact</button></form></section>
  <section class="card"><h2>Ready for approval?</h2><ul class="checks">${iaGate(d).map(([t, ok]) => `<li>${tag(ok ? "met" : "open", ok ? "ok" : "bad")}<span>${t}</span></li>`).join("")}</ul><label style="margin-top:12px">Assessor<input value="${esc(d.assessor)}" data-ia="assessor" data-k="assessor"></label><label>Approver<input value="${esc(d.approver)}" data-ia="approver" data-k="approver"></label><button class="b" data-act="iaApprove" data-k="iaOk" ${iaGate(d).every((x) => x[1]) ? "" : "disabled"}>Approve and lock</button></section></div>`
  : `<section class="card">${a ? `<h2>${a.id}, approved by ${esc(a.approved_by)}</h2>${rows}<p style="margin-top:12px"><strong>Conclusion:</strong> ${nice(a.conclusion)}. ${esc(a.conditions ?? "")}</p><p>This assessment is locked.</p>` : `<p>${esc(s.name)} is in use without an assessment.</p>`}<button class="b" data-act="iaStart" data-k="iaStart">Start a new assessment</button></section>`);
};

// ── Risks ──
V.risk = () => {
  const list = [...risks].sort((a, b) => cur(b) - cur(a)), r = risks.find((x) => x.id === ui.risk), sev = Math.max(r.severity_organization, r.severity_individuals, r.severity_society), n = cur(r), t = r.treatments[0];
  const heat = [5, 4, 3, 2, 1].map((s) => `<span class="ax">${s}</span>` + [1, 2, 3, 4, 5].map((l) => { const at = risks.filter((x) => (x.residual_likelihood ?? x.likelihood) === l && (x.residual_severity ?? Math.max(x.severity_organization, x.severity_individuals, x.severity_society)) === s); return `<span class="h-${level(l * s)}">${at.length ? `<b title="${at.map((x) => x.id).join(", ")}">${at.length}</b>` : "&nbsp;"}</span>`; }).join("")).join("");
  const range = (k, name) => `<label>${name}: ${r[k]}<input type="range" min="1" max="5" value="${r[k]}" data-range="${k}" data-k="${k}"></label>`;
  return head("Risk register", `Severity is rated for the organization, for individuals and for society. The worst rating counts, so harm to people cannot be averaged away. Acceptance threshold: ${crit.acceptance_threshold} of 25.`) +
  `<div class="cols wide"><section class="card scroll"><h2>All risks</h2><table><thead><tr><th>ID</th><th>Risk</th><th>Score</th><th>Status</th></tr></thead><tbody>${list.map((x) => `<tr class="${x.id === r.id ? "sel" : ""}"><td class="ref">${x.id}</td><td><button class="link" data-risk="${x.id}" data-k="${x.id}">${esc(x.title)}</button><br>${esc(systems.find((y) => y.id === x.system_id)?.name)}</td><td>${tag(`${cur(x)} ${level(cur(x))}`, LV[level(cur(x))])}</td><td>${nice(x.status)}</td></tr>`).join("")}</tbody></table></section>
  <section class="card"><h2>Risk map</h2><div class="heat" role="img" aria-label="Number of risks by likelihood and severity">${heat}<span class="ax"></span>${[1, 2, 3, 4, 5].map((x) => `<span class="ax">${x}</span>`).join("")}</div><p style="margin-top:8px">Severity upwards, likelihood to the right.</p></section></div>
  <div class="cols"><section class="card"><h2>${r.id}: ${esc(r.title)}</h2><p>${esc(r.description)}</p>${range("likelihood", "Likelihood")}${range("severity_organization", "Severity for the organization")}${range("severity_individuals", "Severity for individuals")}${range("severity_society", "Severity for society")}<p>Inherent score: ${r.likelihood} × ${sev} = <strong>${r.likelihood * sev}</strong>${r.residual_likelihood ? `. Residual: ${r.residual_likelihood} × ${r.residual_severity} = <strong>${n}</strong>` : ""}</p></section>
  <section class="card"><h2>Treat and accept</h2>${t ? `<p><strong>${t.id}:</strong> ${esc(t.description)}</p><p>Controls: ${t.controls.map((c) => `<span class="ref" title="${esc(title(c))}">${c}</span>`).join(", ")}</p><p>${tag(t.status, t.status === "implemented" ? "ok" : "warn")} ${t.effectiveness ? tag(`verified ${t.effectiveness}`, "ok") : ""}</p>` : `<form id="trtf"><label>Planned treatment<input name="description" required></label><label>Control it relies on<select name="control">${opts(Object.fromEntries(DATA.controls.map((c) => [c.id, `${c.id} ${c.title}`])), "A.6.2.6")}</select></label><button class="b alt">Add treatment</button></form>`}
  <div class="row"><button class="b alt" data-act="treatOk" data-k="treatOk" ${!t || t.effectiveness ? "disabled" : ""}>Mark treatment verified</button><button class="b alt" data-act="residual" data-k="residual" ${t?.effectiveness && !r.residual_likelihood ? "" : "disabled"}>Set residual to 1 × ${sev}</button></div>
  ${r.status === "accepted" ? `<p>Accepted by ${esc(r.accepted_by)}. ${esc(r.acceptance_rationale)}</p>` : `${n > crit.acceptance_threshold ? `<label>Reason for an exception<textarea id="exc" placeholder="Score ${n} is above the threshold of ${crit.acceptance_threshold}, so a reason is required"></textarea></label>` : ""}<button class="b" data-act="accept" data-k="accept">Accept as ${esc(CEO.split(",")[0])}</button>`}
  <p class="note" style="margin-top:14px">Changing a score cancels an earlier acceptance. A residual score needs a treatment that was verified as effective. Past acceptances stay in <button class="link" data-go="gov">risk governance</button>.</p></section></div>`;
};

// ── Gap ──
const STAT = { not_assessed: "Not assessed", not_implemented: "Not implemented", partial: "Partial", implemented: "Implemented", not_applicable: "Not applicable" };
const SCOL = { implemented: "#2c8a50", partial: "#e2a21b", not_implemented: "#c4453f", not_applicable: "#8b9993", not_assessed: "#dde3e0" };
const score = (rows) => { const n = (s) => rows.filter((r) => r.status === s).length, d = n("implemented") + n("partial") + n("not_implemented"); return d ? Math.round((100 * (n("implemented") + n("partial") / 2)) / d) : null; };
const PH = [["1. Foundation", /^(4\.|5\.|6\.1\.1|6\.3|7\.|A\.2\.|A\.3\.)/, 0.25], ["2. Inventory, impact and risk", /^(6\.|8\.2|8\.4|A\.4\.|A\.5\.)/, 0.25], ["3. Operational controls", /^(8\.|A\.)/, 0.35], ["4. Audit, review and improvement", /./, 0.15]];
V.gap = () => {
  const isC = (r) => !r.requirement_id.startsWith("A."), box = (t, rows) => { const s = score(rows); return `<section class="card"><h2>${t}</h2><div class="big">${s === null ? "–" : s + "%"}</div><div class="meter" aria-hidden="true">${Object.keys(SCOL).map((k) => `<i style="width:${(100 * rows.filter((r) => r.status === k).length) / rows.length}%;background:${SCOL[k]}"></i>`).join("")}</div><p>${Object.keys(STAT).filter((k) => rows.some((r) => r.status === k)).map((k) => `${rows.filter((r) => r.status === k).length} ${STAT[k].toLowerCase()}`).join(", ")}</p></section>`; };
  const areas = [...new Set(gap.map((g) => areaOf(g.requirement_id)))], used = new Set(), open = gap.filter((g) => ["partial", "not_implemented"].includes(g.status));
  let at = 0;
  const road = PH.map(([n, re, sh]) => { const a = Math.round(at * ui.weeks); at += sh; const b = Math.round(at * ui.weeks), it = open.filter((g) => !used.has(g.requirement_id) && re.test(g.requirement_id)); it.forEach((g) => used.add(g.requirement_id)); return `<tr><td><strong>${n}</strong><br>Weeks ${a + 1} to ${b}</td><td>${it.map((g) => `<span class="ref" title="${esc(g.title)}">${g.requirement_id}</span>`).join(", ") || "Nothing open"}</td></tr>`; }).join("");
  return head("Gap assessment", `All ${DATA.clauses.length} sub-clauses and ${DATA.controls.length} controls. Change a status and the scores and roadmap follow. Clauses 4 to 10 cannot be marked not applicable.`) +
  `<div class="cols">${box("Clauses 4 to 10", gap.filter(isC))}${box("Annex A controls", gap.filter((g) => !isC(g)))}</div>
  <section class="card"><div class="row"><label>Show<select data-bind="area" data-k="area">${opts(Object.fromEntries(areas.map((a) => [a, areaName(a)])), ui.area)}</select></label></div><div class="scroll"><table><thead><tr><th>Ref</th><th>Requirement</th><th>Status</th></tr></thead><tbody>${gap.filter((g) => areaOf(g.requirement_id) === ui.area).map((g) => { const q = reqs.find((x) => x.id === g.requirement_id), st = { ...STAT }; if (isC(g)) delete st.not_applicable; return `<tr><td class="ref">${g.requirement_id}</td><td><strong>${esc(g.title)}</strong><br>${esc(q.summary)}<br><span style="color:var(--soft)">Typical evidence: ${esc(q.evidence.join("; "))}</span></td><td><select data-gap="${g.requirement_id}" data-k="g${g.requirement_id}" aria-label="Status of ${g.requirement_id}">${opts(st, g.status)}</select></td></tr>`; }).join("")}</tbody></table></div></section>
  <section class="card"><h2>Roadmap</h2><label>Length: ${ui.weeks} weeks<input type="range" min="8" max="52" value="${ui.weeks}" data-num="weeks" data-k="weeks"></label><div class="scroll"><table><tbody>${road}</tbody></table></div></section>`;
};

// ── Related frameworks ──
const DEC = { undecided: "Not decided", in_scope: "In scope", watching: "Watching", out_of_scope: "Out of scope" };
const frameworks = DATA.frameworks.map((f) => { const s = S.frameworks.find((x) => x.id === f.id); return { ...f, decision: s.decision, near: s.region_matches_profile }; });
const FS = { iso_part_done: ["ISO part done", "ok"], partly_done: ["Partly done", "warn"], not_started: ["Not started", "bad"], not_assessed: ["Not assessed", ""], not_applicable: ["Not applicable", ""], outside_iso42001: ["Outside ISO 42001", "info"] };
const FCOL = { iso_part_done: SCOL.implemented, partly_done: SCOL.partial, not_started: SCOL.not_implemented, not_assessed: SCOL.not_assessed, not_applicable: SCOL.not_applicable, outside_iso42001: "#3d6f9e" };
const statusOf = (r) => gap.find((g) => g.requirement_id === r).status;
const itemState = (refs) => { // same rule as itemState in src/frameworks.ts
  if (!refs.length) return "outside_iso42001";
  const s = refs.map(statusOf).filter((x) => x !== "not_applicable");
  return !s.length ? "not_applicable" : s.every((x) => x === "implemented") ? "iso_part_done" : s.some((x) => x === "implemented" || x === "partial") ? "partly_done" : s.every((x) => x === "not_assessed") ? "not_assessed" : "not_started";
};
V.fw = () => {
  const shown = frameworks.filter((f) => ui.fwRegion === "all" || f.region === ui.fwRegion), f = shown.find((x) => x.id === ui.fw) ?? shown[0], st = f.items.map((x) => itemState(x.refs)), n = (k) => st.filter((x) => x === k).length;
  const regions = { all: "All regions", ...Object.fromEntries([...new Set(frameworks.map((x) => x.region))].map((r) => [r, r])) }, due = frameworks.filter((x) => x.near && !x.sector && x.decision === "undecided"), skipped = DATA.notMapped.filter((x) => ui.fwRegion === "all" || x.region === ui.fwRegion);
  return head("Related frameworks", `${frameworks.length} AI laws, standards and frameworks, mapped to ISO/IEC 42001. See how much of each your ISO 42001 work already covers, and what you still have to do separately.`) +
  `<div class="row"><label>Region<select data-bind="fwRegion" data-k="fwRegion">${opts(regions, ui.fwRegion)}</select></label></div>
  <div class="cols docs"><section class="card"><ul class="picks">${shown.map((x) => `<li><button data-fw="${x.id}" data-k="fw${x.id}" ${x === f ? 'aria-current="true"' : ""}>${esc(x.name)}<span>${x.region}${x.province ? ` (${x.province})` : ""}, ${esc(x.force)}${x.decision === "undecided" ? "" : `, ${DEC[x.decision].toLowerCase()}`}</span></button></li>`).join("")}</ul></section>
  <div style="min-width:0"><section class="card"><h2>${esc(f.name)}</h2><dl><dt>Issued by</dt><dd>${esc(f.publisher)}</dd><dt>Status</dt><dd>${esc(f.status)}</dd><dt>Look at it when</dt><dd>${esc(f.applies_when)}</dd><dt>Source</dt><dd><a href="${esc(f.source)}" target="_blank" rel="noopener">${esc(new URL(f.source).hostname.replace("www.", ""))}</a></dd></dl>
  <form id="fwf" style="margin-top:16px"><div class="cols" style="gap:0 14px"><label>Decision<select name="decision">${opts({ in_scope: DEC.in_scope, watching: DEC.watching, out_of_scope: DEC.out_of_scope }, f.decision)}</select></label><label>Decided by<input name="decided_by" required value="${esc(CEO)}"></label></div><label>Reason<input name="reason" required placeholder="Why it does or does not matter to you"></label><button class="b">Record decision</button></form></section>
  <section class="card"><h2>What your ISO 42001 work covers</h2><div class="meter" aria-hidden="true">${Object.keys(FCOL).map((k) => `<i style="width:${(100 * n(k)) / st.length}%;background:${FCOL[k]}"></i>`).join("")}</div><p>${Object.keys(FS).filter(n).map((k) => `${n(k)} ${FS[k][0].replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())}`).join(", ")}</p>
  <div class="scroll"><table><thead><tr><th>Item</th><th>State</th><th>ISO 42001</th></tr></thead><tbody>${f.items.map((x, i) => `<tr><td><strong>${esc(x.id)}</strong> ${esc(x.title)}${x.extra ? `<br><span style="color:var(--soft)">Extra work: ${esc(x.extra)}</span>` : ""}</td><td>${`<span class="tag ${FS[st[i]][1]}">${FS[st[i]][0]}</span>`}</td><td>${x.refs.map((r) => `<span class="ref" title="${esc(title(r))}: ${STAT[statusOf(r)].toLowerCase()}">${r}</span>`).join(", ") || "None"}</td></tr>`).join("")}</tbody></table></div></section>
  <p class="note">“ISO part done” means the linked ISO 42001 requirements are implemented. It does not mean this framework is met. The mapping is this project's own judgement, not an official crosswalk or legal advice. Statuses were checked on ${DATA.checkedOn}.</p></div></div>
  ${due.length ? `<p class="note">In your regions and not decided yet: ${due.map((x) => `<button class="link" data-fw="${x.id}">${esc(x.name)}</button>`).join(", ")}.</p>` : ""}
  <section class="card"><h2>Checked, but not mapped</h2><p>${skipped.length ? "Bills that are not law yet, rules for one profession, and plans, statements or research with nothing to implement." : "Nothing for this region."}</p>${skipped.length ? `<details><summary>Show all ${skipped.length}</summary><dl style="margin-top:10px">${skipped.map((x) => `<dt>${esc(x.name)}</dt><dd>${esc(x.why)}</dd>`).join("")}</dl></details>` : ""}</section>`;
};

// ── SoA ──
V.soa = () => {
  const e = soa.entries, und = e.filter((x) => x.applicable === null || !x.justification?.trim()), draft = soa.status === "draft";
  const areas = Object.keys(DATA.areas);
  return head("Statement of Applicability", "Which Annex A controls apply, and why. Controls used to treat a risk are included automatically and cannot be excluded while the treatment stands.") +
  `<section class="card"><div class="row"><strong>Version ${soa.version}</strong>${tag(soa.status, draft ? "warn" : "ok")}<span>${e.filter((x) => x.applicable).length} included, ${e.filter((x) => x.applicable === false).length} excluded${und.length ? `, ${und.length} without a justification` : ""}</span>${draft ? `<button class="b" data-act="soaOk" data-k="soaOk" ${und.length ? "disabled" : ""}>Approve and lock</button>` : `<button class="b" data-act="soaNew" data-k="soaNew">Start version ${soa.version + 1}</button>`}</div>
  <div class="row"><label>Area<select data-bind="soaArea" data-k="soaArea">${opts(Object.fromEntries(areas.map((a) => [a, areaName(a)])), ui.soaArea)}</select></label></div>
  <div class="scroll"><table><thead><tr><th>Control</th><th>Applies</th><th>Justification</th><th>Status</th></tr></thead><tbody>${e.filter((x) => areaOf(x.control_id) === ui.soaArea).map((x) => { const lock = x.basis === "risk_treatment"; return `<tr><td><span class="ref">${x.control_id}</span><br>${esc(x.title)}</td><td><input type="checkbox" data-soa="${x.control_id}" data-k="s${x.control_id}" aria-label="${x.control_id} applies" ${x.applicable ? "checked" : ""} ${!draft || lock ? "disabled" : ""}></td><td>${draft && !lock ? `<textarea data-just="${x.control_id}" data-k="j${x.control_id}" aria-label="Justification for ${x.control_id}">${esc(x.justification)}</textarea>` : `${esc(x.justification)}${lock && draft ? "<br>" + tag("locked by risk treatment", "info") : ""}`}</td><td>${nice(x.applicable ? x.implementation_status : "not_applicable")}</td></tr>`; }).join("")}</tbody></table></div></section>`;
};

// ── Documents ──
function md(src) {
  const inl = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>").replace(/\[TO COMPLETE[^\]]*\]/g, "<mark>$&</mark>");
  const out = [], L = src.split("\n");
  for (let i = 0; i < L.length; i++) {
    const l = L[i]; let m;
    if (!l.trim()) continue;
    if ((m = /^(#{1,3}) (.*)/.exec(l))) out.push(`<h${m[1].length}>${inl(m[2])}</h${m[1].length}>`);
    else if (l.startsWith("|")) { const r = []; while (L[i]?.startsWith("|")) r.push(L[i++].slice(1, -1).split("|").map((c) => c.trim())); i--; out.push(`<div class="scroll"><table><thead><tr>${r[0].map((c) => `<th>${inl(c)}</th>`).join("")}</tr></thead><tbody>${r.slice(2).map((x) => `<tr>${x.map((c) => `<td>${inl(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`); }
    else if (/^\s*(-|\d+\.) /.test(l)) { const ol = /^\s*\d/.test(l), it = []; while (/^\s*(-|\d+\.) /.test(L[i] ?? "")) it.push(L[i++].replace(/^\s*(-|\d+\.) /, "")); i--; const t = ol ? "ol" : "ul"; out.push(`<${t}>${it.map((x) => `<li>${inl(x)}</li>`).join("")}</${t}>`); }
    else out.push(`<p>${inl(l)}</p>`);
  }
  return out.join("");
}
function renderTpl(t) {
  const s = systems.find((x) => x.id === ui.docSys), o = S.org, now = new Date(), iso = (d) => d.toISOString().slice(0, 10), nx = new Date(now); nx.setFullYear(nx.getFullYear() + 1);
  const tbl = (r, c) => (r.length ? `| ${c.map(nice).join(" | ")} |\n|${c.map(() => "---").join("|")}|\n${r.map((x) => `| ${c.map((k) => String(x[k] ?? "–")).join(" | ")} |`).join("\n")}` : "None recorded.");
  const L = ["Rare", "Unlikely", "Possible", "Likely", "Almost certain"], Z = ["Negligible", "Minor", "Moderate", "Major", "Severe or irreversible"];
  const v = { org: o.name, scope: o.scope, jurisdictions: o.jurisdictions.join(", "), ai_roles: o.ai_roles.join(", "), top_management: CEO, aims_manager: LEAD, role_rows: o.other_roles.map((r) => `| ${r.role} | ${r.person} |`).join("\n"), owner: ui.owner, today: iso(now), next_review: iso(nx), criteria_note: `Approved by ${crit.approved_by}.`, threshold: crit.acceptance_threshold, low_max: crit.low_max, medium_min: crit.low_max + 1, medium_max: crit.medium_max, high_min: crit.medium_max + 1, high_max: crit.high_max, critical_min: crit.high_max + 1, scale: L.map((x, i) => `| ${i + 1} | ${x} | ${Z[i]} |`).join("\n"),
    ia_state: nice(s.ia), resources: tbl(s.resources, ["id", "type", "name", "description"]), datasets: tbl(s.resources.filter((r) => r.type === "data"), ["id", "name", "origin", "licence_or_legal_basis", "quality_notes", "retention"]), sys_treatments: tbl(risks.filter((r) => r.system_id === s.id).flatMap((r) => r.treatments), ["id", "risk_id", "description", "controls", "status", "effectiveness"]), sys_risks: tbl(risks.filter((r) => r.system_id === s.id).map((r) => ({ ...r, current_level: level(cur(r)) })), ["id", "title", "current_level", "status"]) };
  for (const [k, x] of Object.entries(s)) if (typeof x !== "object" || Array.isArray(x)) v["sys." + k] = Array.isArray(x) ? x.join(", ") : typeof x === "boolean" ? (x ? "Yes" : "No") : k === "name" || k === "id" || / /.test(x ?? "") ? x : nice(x);
  v["sys.supplier"] = s.supplier ?? "None recorded";
  return t.body.replace(/\{\{([\w.]+)\}\}/g, (_, k) => v[k] ?? "–");
}
// ── Documents: policies, procedures and evidence forms share one pane ──
const KINDS = { policy: "Policies", procedure: "Procedures", record: "Records for one AI system", evidence: "Evidence forms" };
function docPane(view, kinds) {
  const l = DATA.templates.filter((t) => kinds.includes(t.kind)), t = l.find((x) => x.key === ui.tpl[view]) ?? l[0], body = renderTpl(t), todo = new Set(body.match(/\[TO COMPLETE[^\]]*\]/g)).size;
  return `<div class="cols docs"><div><section class="card">${kinds.map((k) => `<h2>${KINDS[k]}</h2><ul class="picks">${l.filter((x) => x.kind === k).map((x) => `<li><button data-tpl="${x.key}" data-view="${view}" data-k="t${x.key}" ${x === t ? 'aria-current="true"' : ""}>${esc(x.title)}<span>${x.requirements.join(", ")}</span></button></li>`).join("")}</ul>`).join("")}</section>
  <section class="card"><h2>Details</h2>${t.per_system ? `<label>AI system<select data-bind="docSys" data-k="docSys">${opts(sysNames(), ui.docSys)}</select></label>` : `<label>Organization<input data-org data-k="org" value="${esc(S.org.name)}"></label>`}<label>Document owner<input data-owner data-k="owner" value="${esc(ui.owner)}"></label><p>${tag(`${todo} to complete`, todo ? "warn" : "ok")}</p>
  ${t.key === "ai_policy" ? (ui.policyOk ? `<p>${tag("approved", "ok")}</p>` : `<button class="b" data-act="policy" data-k="policy">Pretend the ${todo} markers are filled, then approve</button>`) : ""}</section></div><article class="doc" tabindex="0" aria-label="Document preview">${md(body)}</article></div>`;
}
V.policy = () => head("Policy generator", "Policies are filled from your records. What the server does not know stays marked, and a document with open markers cannot be approved.") + docPane("policy", ["policy"]);
V.procs = () => head("Procedures", "How the work is done, step by step, plus the records you keep for each AI system. Pick one to see it filled with the sample company's data.") + docPane("procs", ["procedure", "record"]);

// ── Audit ──
const reqOpts = (v) => opts(Object.fromEntries(reqs.map((r) => [r.id, `${r.id} ${r.title}`])), v);
const FT = { minor_nonconformity: "Minor nonconformity", major_nonconformity: "Major nonconformity", observation: "Observation", improvement_opportunity: "Improvement opportunity" };
const isNc = (f) => f.type.endsWith("nonconformity"), stage = (f) => { const c = f.corrective_actions; return !c.length ? "none" : c.some((x) => x.status === "open") ? "open" : c.some((x) => x.status === "implemented") ? "implemented" : "closed"; };
const findForm = (extra, sub) => `<form class="card" id="findf"><h2>Record a finding</h2><p>${sub}</p><div class="cols" style="gap:0 14px">${extra}<label>Type<select name="type">${opts(FT)}</select></label><label>Requirement<select name="requirement_id">${reqOpts("A.8.3")}</select></label></div><label>What was found<textarea name="description" required></textarea></label><label>Objective evidence<input name="objective_evidence" required></label><button class="b alt">Record finding</button></form>`;
V.audit = () => {
  const running = audits.find((a) => a.status !== "completed");
  return head("Internal audit", "Plan an audit, record findings with evidence, then complete it. Completing locks the audit to new findings. Corrective actions continue in the improvement plan.") +
  (running ? `<section class="card"><h2>${running.id}: ${esc(running.title)}</h2><p>${tag(running.status, "warn")}</p><dl><dt>Scope</dt><dd>${esc(running.scope)}</dd><dt>Lead auditor</dt><dd>${esc(running.lead_auditor)}</dd><dt>Independence</dt><dd>${esc(running.independence_statement)}</dd></dl></section>${findForm("", `Recorded under ${running.id}.`)}
  <form class="card" id="audok"><h2>Complete the audit</h2><label>Conclusion<textarea name="conclusion" required></textarea></label><button class="b">Complete and lock</button></form>`
  : `<form class="card" id="audf"><h2>Plan a new audit</h2><div class="cols" style="gap:0 14px"><label>Title<input name="title" required value="AI data and supplier controls"></label><label>Lead auditor<input name="lead_auditor" required value="Marc Dubois, external auditor"></label><label>Clause or control to audit<select name="requirement_id">${reqOpts("A.10.3")}</select></label><label>Why is the auditor independent?<input name="independence_statement" required placeholder="Required, for example: no role in this area"></label></div><label>Scope<input name="scope" required value="Data quality records and the LLM vendor"></label><button class="b">Plan audit</button></form>`) +
  [...audits].reverse().map((a) => { const f = findings.filter((x) => x.audit_id === a.id); return `<section class="card"><h2>${a.id}: ${esc(a.title)}</h2><p>${tag(a.status, a.status === "completed" ? "ok" : "warn")} ${a.completed_on ? `Completed ${esc(a.completed_on)}` : ""}</p>${a.conclusion ? `<p><strong>Conclusion:</strong> ${esc(a.conclusion)}</p>` : ""}${f.length ? `<div class="scroll"><table><thead><tr><th>ID</th><th>Finding</th><th>Evidence</th><th>Action</th></tr></thead><tbody>${f.map((x) => `<tr><td class="ref">${x.id}</td><td>${tag(x.type, isNc(x) ? "bad" : "info")} <span class="ref">${x.requirement_id}</span><br>${esc(x.description)}</td><td>${esc(x.objective_evidence)}</td><td><button class="link" data-find="${x.id}">${{ none: isNc(x) ? "Needed" : "None", open: "Open", implemented: "To be checked", closed: "Closed" }[stage(x)]}</button></td></tr>`).join("")}</tbody></table></div>` : "<p>No findings recorded.</p>"}</section>`; }).join("");
};

// ── Improvement plan ──
const COLS = { none: "No action yet", open: "Action open", implemented: "To be checked", closed: "Closed" };
V.improve = () => {
  const f = findings.find((x) => x.id === ui.find) ?? findings[0], c = f.corrective_actions.at(-1);
  return head("Improvement plan", "Everything that needs fixing or could be better, from audits, incidents, reviews and monitoring. An action is only closed when someone other than its owner confirms that it worked.") +
  `<div class="board">${Object.entries(COLS).map(([k, t]) => { const l = findings.filter((x) => stage(x) === k); return `<section><h2>${t} <span>${l.length}</span></h2>${l.map((x) => `<button class="tile" data-find="${x.id}" data-k="f${x.id}" ${x === f ? 'aria-current="true"' : ""}><span class="ref">${x.id}</span> ${tag(x.type, isNc(x) ? "bad" : "info")}<br>${esc(x.description)}</button>`).join("") || "<p>Nothing here.</p>"}</section>`; }).join("")}</div>
  <div class="cols"><section class="card" id="detail"><h2>${f.id}: ${esc(f.description)}</h2><dl><dt>Type</dt><dd>${tag(f.type, isNc(f) ? "bad" : "info")}</dd><dt>Requirement</dt><dd><span class="ref">${f.requirement_id}</span> ${esc(title(f.requirement_id))}</dd><dt>Came from</dt><dd>${nice(f.source)} ${esc(f.audit_id ?? f.incident_id ?? "")}</dd><dt>Evidence</dt><dd>${esc(f.objective_evidence)}</dd>${c ? `<dt>Action</dt><dd><span class="ref">${c.id}</span> ${esc(c.action)}</dd><dt>Root cause</dt><dd>${esc(c.root_cause)}</dd><dt>Owner</dt><dd>${esc(c.owner)}, due ${esc(c.due_date)}</dd><dt>Status</dt><dd>${tag(c.status, c.status === "closed" ? "ok" : "warn")}</dd>${c.verified_by ? `<dt>Checked by</dt><dd>${esc(c.verified_by)}: ${esc(c.effectiveness_result)}</dd>` : ""}` : ""}</dl>
  ${!c ? `<form id="actf"><h3>Plan an action</h3><label>Root cause<input name="root_cause" required></label><label>Action<input name="action" required></label><div class="cols" style="gap:0 14px"><label>Owner<input name="owner" required value="${esc(LEAD)}"></label><label>Due<input name="due_date" type="date" required value="${plus(90)}"></label></div><button class="b">Add action</button></form>`
  : c.status === "open" ? `<p style="margin-top:14px"><button class="b" data-act="carDone" data-k="car">Mark implemented</button></p>`
  : c.status === "implemented" ? `<form id="closef" style="margin-top:14px"><label>Did it work? Say how you know<input name="effectiveness_result" required placeholder="What was checked, and the result"></label><label>Checked by<input name="verified_by" required value="${esc(c.owner)}"></label><button class="b">Close action</button></form>` : ""}</section>
  ${findForm(`<label>Came from<select name="source">${opts({ monitoring: "Monitoring", management_review: "Management review", other: "Other" })}</select></label>`, "For anything found outside an audit, including ideas for improvement.")}</div>`;
};

// ── Evidence ──
const applies = () => reqs.filter((r) => soa.entries.find((e) => e.control_id === r.id)?.applicable !== false);
const proven = () => new Set(evidence.filter((e) => e.verification === "accepted" && !(e.valid_until && e.valid_until < plus(0))).flatMap((e) => e.requirement_ids));
V.evidence = () => {
  const ok = proven(), need = applies(), hit = need.filter((r) => ok.has(r.id)), weak = gap.filter((g) => g.status === "implemented" && !ok.has(g.requirement_id)), e = evidence.find((x) => x.id === ui.ev) ?? evidence.at(-1);
  return head("Evidence", "Proof that each requirement is met. The server stores where the proof is, not the file itself. It only counts once a second person has checked it.") +
  `<div class="cols wide"><section class="card scroll"><h2>Register</h2><table><thead><tr><th>ID</th><th>Evidence</th><th>Supports</th><th>Check</th></tr></thead><tbody>${evidence.map((x) => `<tr class="${x === e ? "sel" : ""}"><td class="ref">${x.id}</td><td><button class="link" data-ev="${x.id}" data-k="e${x.id}">${esc(x.title)}</button><br>${esc(x.location)}</td><td>${x.requirement_ids.map((r) => `<span class="ref" title="${esc(title(r))}">${r}</span>`).join(", ")}</td><td>${tag(x.verification, { accepted: "ok", rejected: "bad" }[x.verification] ?? "warn")}</td></tr>`).join("")}</tbody></table></section>
  <section class="card"><h2>Coverage</h2><div class="big">${hit.length} of ${need.length}</div><p>applicable requirements have checked evidence</p><div class="meter" aria-hidden="true"><i style="width:${(100 * hit.length) / need.length}%;background:#2c8a50"></i></div><h3>Marked implemented, but not proven</h3><p>${weak.map((g) => `<span class="ref" title="${esc(g.title)}">${g.requirement_id}</span>`).join(", ") || "None"}</p></section></div>
  <div class="cols"><section class="card"><h2>Check ${e.id}: ${esc(e.title)}</h2><p>Collected by ${esc(e.collected_by)} on ${esc(e.collected_on)}.</p>${e.verified_by ? `<p>${tag(e.verification, e.verification === "accepted" ? "ok" : "bad")} by ${esc(e.verified_by)}: ${esc(e.verification_notes)}</p>` : `<form id="verf"><label>Who checked it?<input name="verified_by" required value="${esc(e.collected_by)}"></label><label>What was checked<input name="notes" required></label><label>Result<select name="result">${opts({ accepted: "Accepted", rejected: "Rejected" })}</select></label><button class="b">Record check</button></form>`}</section>
  <form class="card" id="evf"><h2>Register evidence</h2><label>Title<input name="title" required></label><label>Where it is<input name="location" required placeholder="Link, file path or ticket"></label><div class="cols" style="gap:0 14px"><label>Supports<select name="requirement_id">${reqOpts("5.2")}</select></label><label>Collected by<input name="collected_by" required value="${esc(LEAD)}"></label></div><button class="b alt">Register</button></form></div>
  <h2 class="part">Evidence forms</h2><p class="lead">Six forms for proof you have to write yourself. Known facts are filled in. Approve the finished form, then register it above.</p>` + docPane("evidence", ["evidence"]);
};

// ── CSV import ──
const CSV = {
  risks: { name: "Risks", tool: "create_risk", sample: `title,description,system_id,risk_source,affected_objectives,likelihood,severity_organization,severity_individuals,severity_society,owner
Vendor changes the model without notice,Outputs change and earlier tests no longer apply,SYS-002,C.3.6,C.2.8;C.2.10,3,3,2,1,"Liam Chen, Support Director"
Recruiters trust the score too much,Reviewers stop reading low-ranked CVs,SYS-001,C.3.3,C.2.5;C.2.1,6,3,4,2,"Sofia Marin, Head of ML"` },
  ai_systems: { name: "AI systems", tool: "register_ai_system", sample: `name,description,intended_use,org_roles,lifecycle_stage,owner,automation_level,uses_personal_data,jurisdictions,eu_ai_act_class
Support chatbot,Answers customer questions,First-line support,user,operation,"Liam Chen, Support Director",assists_human,yes,Canada;EU,undetermined
Invoice reader,"Reads invoices, extracts totals",Bookkeeping,customer,operation,Ana Ruiz,assists_human,no,Canada,minimal_risk` },
  gap_statuses: { name: "Gap assessment statuses", tool: null, sample: `requirement_id,status,notes
7.4,implemented,Communication plan published
9.1,partial,Measures defined for RankRight only
5.2,not_applicable,We are a small company` },
};
/** Same grammar as the server's parser: quotes, doubled quotes, line breaks inside cells. */
function parseCsv(s) {
  const rows = [[]]; let cell = "", q = false; s = s.replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) { if (c !== '"') cell += c; else if (s[i + 1] === '"') { cell += '"'; i++; } else q = false; }
    else if (c === '"' && cell === "") q = true;
    else if (c === "," || c === "\n") { rows.at(-1).push(cell); cell = ""; if (c === "\n") rows.push([]); }
    else if (c !== "\r") cell += c;
  }
  if (q) throw Error("Unclosed quote in CSV.");
  rows.at(-1).push(cell);
  const [h, ...b] = rows.filter((r) => r.some((c) => c.trim()));
  if (!h || !b.length) throw Error("The CSV needs a header and at least one row.");
  const keys = h.map((k) => k.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  return b.map((r, n) => { if (r.length > keys.length) throw Error(`Row ${n + 2} has ${r.length} cells but the header has ${keys.length}.`); return Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()])); });
}
function checkCsv(kind, text) {
  let rows; try { rows = parseCsv(text); } catch (e) { return { errors: [e.message], records: [] }; }
  const errors = [], records = [], sc = DATA.tools.find((t) => t.name === CSV[kind].tool)?.schema, seen = new Set();
  rows.forEach((r, n) => {
    const bad = [], o = {};
    if (kind === "gap_statuses") {
      for (const k of Object.keys(r)) if (!["requirement_id", "status", "notes"].includes(k)) bad.push(`unknown column ${k}`);
      const g = gap.find((x) => x.requirement_id === r.requirement_id);
      if (!g) bad.push(`"${r.requirement_id}" is not in this assessment`);
      else if (seen.has(r.requirement_id)) bad.push(`${r.requirement_id} appears twice`);
      else if (!STAT[r.status]) bad.push(`status must be one of ${Object.keys(STAT).join(", ")}`);
      else if (r.status === "not_applicable" && !r.requirement_id.startsWith("A.")) bad.push(`${r.requirement_id} is a management system requirement and cannot be not_applicable`);
      else if (["partial", "not_applicable"].includes(r.status) && !r.notes) bad.push(`explain the ${r.status} status in notes`);
      seen.add(r.requirement_id); Object.assign(o, r);
    } else {
      for (const [k, v] of Object.entries(r)) {
        const p = sc.properties[k]; if (v === "") continue;
        if (!p) { bad.push(`unknown column ${k}`); continue; }
        if (p.type === "integer") { o[k] = Number(v); if (!Number.isInteger(o[k]) || o[k] < p.minimum || o[k] > p.maximum) bad.push(`${k} must be a whole number from ${p.minimum} to ${p.maximum}, not ${v}`); }
        else if (p.type === "array") { o[k] = v.split(";").map((x) => x.trim()).filter(Boolean); const w = p.items?.enum && o[k].find((x) => !p.items.enum.includes(x)); if (w) bad.push(`${k}: "${w}" is not one of ${p.items.enum.join(", ")}`); }
        else if (p.type === "boolean") { if (!/^(yes|true|1|no|false|0)$/i.test(v)) bad.push(`${k} must be yes or no`); o[k] = /^(yes|true|1)$/i.test(v); }
        else { o[k] = v; if (p.enum && !p.enum.includes(v)) bad.push(`${k}: "${v}" is not one of ${p.enum.join(", ")}`); }
      }
      for (const k of sc.required ?? []) if (o[k] === undefined && sc.properties[k].default === undefined) bad.push(`${k} is missing`);
      if (kind === "risks" && o.system_id && !systems.some((s) => s.id === o.system_id)) bad.push(`${o.system_id} does not exist`);
      if (kind === "ai_systems") { if (seen.has(o.name) || systems.some((s) => s.name === o.name)) bad.push(`"${o.name}" already exists`); seen.add(o.name); }
    }
    if (bad.length) errors.push(`Row ${n + 2}: ${bad.join("; ")}`); else records.push(o);
  });
  return { errors, records };
}
V.csv = () => {
  const k = ui.csvKind, r = ui.csvResult, sc = DATA.tools.find((t) => t.name === CSV[k].tool)?.schema, rq = sc ? sc.required : ["requirement_id", "status"], op = sc ? Object.keys(sc.properties).filter((x) => !rq.includes(x)) : ["notes"];
  return head("CSV import", "Bring in an existing spreadsheet. Every row is checked first. If one row is wrong, nothing is imported, so you never end up with half a file.") +
  `<div class="cols wide"><section class="card"><div class="row"><label>What are you importing?<select data-bind="csvKind" data-k="csvKind">${opts(Object.fromEntries(Object.entries(CSV).map(([a, b]) => [a, b.name])), k)}</select></label></div><label>CSV text<textarea id="csv" data-csv data-k="csv" rows="9" spellcheck="false" class="code">${esc(ui.csv[k] ?? CSV[k].sample)}</textarea></label><div class="row"><button class="b" data-act="csvGo" data-k="csvGo">Check and import</button><button class="b alt" data-act="csvFix" data-k="csvFix">Correct the example</button></div>
  ${r ? (r.errors.length ? `<div class="note"><p><strong>Nothing imported. ${r.errors.length} ${r.errors.length === 1 ? "row has" : "rows have"} errors.</strong></p><ul>${r.errors.map((x) => `<li>${esc(x)}</li>`).join("")}</ul></div>` : r.done ? `<div class="note"><strong>${r.done} imported.</strong> <button class="link" data-go="${{ risks: "risk", ai_systems: "inv", gap_statuses: "gap" }[k]}">See them</button></div>` : "") : ""}</section>
  <section class="card"><h2>Columns</h2><h3>Required</h3><p>${rq.map((x) => `<span class="ref">${x}</span>`).join(", ")}</p><h3>Optional</h3><p>${op.map((x) => `<span class="ref">${x}</span>`).join(", ")}</p><p>Separate several values in one cell with a semicolon.</p><h3>What you would say</h3><p>“Import this risk register. Show me what would be added before you save it.”</p></section></div>`;
};

// ── Risk governance ──
V.gov = () => head("Risk governance", "The rules for judging risk are set once by management. Every acceptance is then kept for good, with the score and threshold of that moment, even after it ends.") +
  `<div class="cols"><form class="card" id="critf"><h2>Risk criteria</h2><p>Score = likelihood × the worst severity, from 1 to 25.</p><div class="cols" style="gap:0 14px">${[["low_max", "Low, up to"], ["medium_max", "Medium, up to"], ["high_max", "High, up to"], ["acceptance_threshold", "Acceptable without an exception, up to"]].map(([k, t]) => `<label>${t}<input name="${k}" type="number" min="1" max="${k === "acceptance_threshold" ? 25 : 24}" value="${crit[k]}" required></label>`).join("")}</div><label>Approved by<input name="approved_by" required value="${esc(crit.approved_by)}"></label><button class="b">Change criteria</button></form>
  <section class="card scroll"><h2>Scales</h2><table><thead><tr><th>Value</th><th>Likelihood</th><th>Severity</th></tr></thead><tbody>${crit.likelihood_scale.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x)}</td><td>${esc(crit.severity_scale[i])}</td></tr>`).join("")}</tbody></table></section></div>
  <section class="card scroll"><h2>Acceptance history</h2><table><thead><tr><th>ID</th><th>Risk</th><th>Accepted by</th><th>Score</th><th>Reason</th><th>State</th></tr></thead><tbody>${acceptances.map((a) => `<tr><td class="ref">${a.id}</td><td class="ref"><button class="link" data-risk="${a.risk_id}">${a.risk_id}</button></td><td>${esc(a.accepted_by)}<br>${esc(a.accepted_at.slice(0, 10))}</td><td>${a.accepted_score}, threshold ${a.threshold}${a.accepted_score > a.threshold ? `<br>${tag("exception", "warn")}` : ""}</td><td>${esc(a.rationale)}${a.exception_justification ? `<br>Exception: ${esc(a.exception_justification)}` : ""}</td><td>${a.ended_at ? `${tag("ended")}<br>${esc(a.end_reason)}` : tag("active", "ok")}</td></tr>`).join("")}</tbody></table></section>
  <p class="note">Still waiting for a decision: ${risks.filter((r) => r.status === "open").map((r) => `<button class="link" data-risk="${r.id}">${r.id}</button>`).join(", ") || "none"}. Accepted earlier, but above today's threshold: ${risks.filter((r) => r.status === "accepted" && cur(r) > crit.acceptance_threshold).map((r) => r.id).join(", ") || "none"}.</p>`;

// ── Resources ──
const RES = { "org/profile": () => S.org, readiness: () => checks().map(([clause, check, ok, detail]) => ({ clause, check, ok, detail })), controls: () => DATA.controls, clauses: () => DATA.clauses, systems: () => systems.map(({ resources, ia, ...s }) => ({ ...s, impact_assessment: ia })), risks: () => risks, soa: () => soa, frameworks: () => frameworks.map(({ items, near, ...f }) => ({ ...f, items: items.length })), "framework/{id}": () => DATA.frameworks[0],
  "control/{id}": () => DATA.controls.find((c) => c.id === "A.5.2"), "system/{id}": () => systems[0], "document/{id}": () => ({ id: "DOC-001", template: "ai_policy", status: ui.policyOk ? "approved" : "draft", content: renderTpl(DATA.templates.find((t) => t.key === "ai_policy")) }) };
V.res = () => {
  const key = (u) => u.replace("iso42001://", ""), json = JSON.stringify(RES[ui.res](), null, 2), n = (k) => DATA.templates.filter((t) => t.kind === k).length;
  return head("Resources", "What comes with the server, and what your assistant can read directly.") +
  `<section class="card facts">${[[DATA.tools.length, "tools"], [DATA.clauses.length, "sub-clauses"], [DATA.controls.length, "Annex A controls"], [DATA.templates.length, "templates"], [S.prompts.length, "guided prompts"], [S.resources.length, "resources"]].map(([a, b]) => `<div><div class="big">${a}</div>${b}</div>`).join("")}</section>
  <div class="cols"><section class="card"><h2>Read-only resources</h2><ul class="picks">${S.resources.map((r) => `<li><button data-res="${key(r.uri)}" data-k="r${key(r.uri)}" ${key(r.uri) === ui.res ? 'aria-current="true"' : ""}><code>${esc(r.uri)}</code><span>${esc(r.description)}</span></button></li>`).join("")}</ul></section><section class="card"><h2>${esc(S.resources.find((r) => key(r.uri) === ui.res).description)}</h2><pre class="json" tabindex="0">${esc(json.length > 6000 ? json.slice(0, 6000) + "\n… shortened on this page" : json)}</pre></section></div>
  <div class="cols"><section class="card"><h2>Guided prompts</h2><dl>${S.prompts.map((p) => `<dt class="ref">${p.name}</dt><dd>${esc(p.description)}</dd>`).join("")}</dl></section><section class="card"><h2>How your data is protected</h2><dl><dt>Storage</dt><dd>Encrypted database on your own computer</dd><dt>Access</dt><dd>Keys for viewer, analyst or admin; only a keyed hash of each key is stored</dd><dt>Approval</dt><dd>${DATA.tools.filter((t) => t.gated).length} tools show the exact change before writing</dd><dt>Audit log</dt><dd>Entries are chained, so edits and gaps show up</dd><dt>Templates</dt><dd>${n("policy")} policies, ${n("procedure")} procedures, ${n("record")} records, ${n("evidence")} evidence forms</dd></dl></section></div>`;
};

// ── Review ──
V.review = () => {
  const n = Object.keys(REVIEW).filter((k) => review.text[k]?.trim()).length, field = (k) => `<label>${REVIEW[k]}<textarea data-rev="${k}" data-k="r${k}" ${review.done ? "disabled" : ""}>${esc(review.text[k])}</textarea></label>`, ks = Object.keys(REVIEW);
  return head("Management review", "Top management looks at seven inputs and records two kinds of decision. The server gathers the facts; the decisions have to come from people.") +
  `<div class="row"><strong>${n} of 9 recorded</strong>${review.done ? tag("completed", "ok") : `<button class="b alt" data-act="pack" data-k="pack">Fill inputs from records</button><button class="b" data-act="revOk" data-k="revOk" ${n < 9 ? "disabled" : ""}>Complete and lock</button>`}</div><div class="cols"><section class="card"><h2>Inputs</h2>${ks.slice(0, 7).map(field).join("")}</section><section class="card"><h2>Decisions</h2>${ks.slice(7).map(field).join("")}<p class="note">Try to complete the review without a decision: the server refuses.</p></section></div>`;
};

// ── Tools ──
const ptype = (p) => (p.enum ? p.enum.join(" | ") : p.type === "array" ? `list of ${p.items?.enum ? p.items.enum.join(" | ") : p.items?.type ?? "items"}` : p.format ?? p.type ?? "value");
V.tools = () => {
  const rank = { viewer: 0, analyst: 1, admin: 2 }, q = ui.q.toLowerCase(), l = DATA.tools.filter((t) => (ui.role === "all" || rank[t.role] <= rank[ui.role]) && `${t.name} ${t.description}`.toLowerCase().includes(q));
  return head("Tools explorer", "What your assistant can call. The API key's role decides which tools it is offered.") + `<div class="row"><label>Search<input data-q data-k="q" value="${esc(ui.q)}"></label><label>Key role<select data-bind="role" data-k="role">${opts({ all: "Any", viewer: "Viewer", analyst: "Analyst", admin: "Admin" }, ui.role)}</select></label><span>${l.length} tools</span></div><section class="card">${l.map((t) => { const p = t.schema?.properties ?? {}, rq = t.schema?.required ?? []; return `<details><summary><span class="ref">${t.name}</span>${tag(t.role)}${t.gated ? tag("needs approval", "warn") : ""}${t.kind === "read" ? tag("read only", "info") : ""}</summary><p>${esc(t.description)}</p>${Object.keys(p).length ? `<div class="scroll"><table><thead><tr><th>Field</th><th>Type</th><th>Notes</th></tr></thead><tbody>${Object.entries(p).map(([k, x]) => `<tr><td class="ref">${k}${rq.includes(k) && x.default === undefined ? "" : " (optional)"}</td><td>${esc(ptype(x))}</td><td>${esc(x.description ?? "")}</td></tr>`).join("")}</tbody></table></div>` : "<p>No fields.</p>"}</details>`; }).join("") || "<p>No tool matches. Try a shorter word.</p>"}</section>`;
};

V.start = () => head("Install it", "You need Node.js 20.11 or later and an MCP client such as Claude Desktop. The package is not on npm yet, so you build it from the project folder.") +
  `<section class="card"><h2>1. Build and set up</h2><pre>cd iso42001-mcp
npm install
npm run build
node dist/index.js init</pre><p>This creates an encrypted database in your home folder and prints a configuration block containing your key.</p><h2 style="margin-top:22px">2. Connect your client</h2><p>In Claude Desktop, open Settings, Developer, Edit Config. Paste the block and restart. It looks like this:</p><pre>{
  "mcpServers": {
    "iso42001": {
      "command": "node",
      "args": ["/path/to/iso42001-mcp/dist/index.js"],
      "env": { "ISO42001_API_KEY": "aims_…" }
    }
  }
}</pre><h2 style="margin-top:22px">3. Say hello</h2><p>“Use the set_up_aims prompt to get us started.”</p></section>
  <section class="card"><h2>Know before you rely on it</h2><ul><li>Control and clause texts are paraphrases, not reviewed by a certified auditor. Use them with your licensed copy of the standard.</li><li>What a tool returns goes to your assistant's model provider.</li><li>If your client has no approval dialog of its own, an assistant could approve its own changes. The setting <code>ISO42001_REQUIRE_ELICITATION=true</code> prevents that.</li><li>Not affiliated with ISO or IEC. Not legal or certification advice.</li></ul></section>`;

// ── Actions ──
const A = {
  change() { const s = systems.find((x) => x.id === ui.sys), w = $("#chg").value.trim(); if (!w) return log("update_ai_system", "Describe the change first."); approve("update_ai_system", [`${s.id} ${s.name}`, `significant change: ${w}`, `impact assessment: ${s.ia} → ${s.ia === "missing" ? "missing" : "outdated by change"}`], () => { if (s.ia !== "missing") s.ia = "outdated_by_change"; const d = draftOf(s.id); if (d) d.stale = true; }); },
  iaStart() { ias.push({ id: `IA-${String(ias.length + 1).padStart(3, "0")}`, system_id: ui.iaSys, status: "draft", assessor: systems.find((s) => s.id === ui.iaSys).owner, approver: "", impacts: [] }); log("create_impact_assessment", "Draft created."); },
  iaExample() { draftOf(ui.iaSys).impacts.push(...EX.map(toImpact)); log("add_impacts", "Four impacts added."); },
  iaApprove() { const d = draftOf(ui.iaSys), s = systems.find((x) => x.id === ui.iaSys); approve("approve_impact_assessment", [`${d.id} for ${s.name}`, "status: draft → approved", `approved by: ${d.approver}`, `impacts: ${d.impacts.length}`, ...(d.stale ? ["Note: started before the latest significant change, so a new assessment is still needed"] : [])], () => { ias.forEach((i) => { if (i.system_id === s.id && i.status === "approved") i.status = "superseded"; }); Object.assign(d, { status: "approved", approved_by: d.approver, conclusion: "proceed" }); if (!d.stale) s.ia = "current"; }); },
  treatOk() { const t = risks.find((x) => x.id === ui.risk).treatments[0]; approve("update_risk_treatment", [t.id, `status: ${t.status} → implemented`, "effectiveness: → effective", "how checked: (you would describe the test here)"], () => Object.assign(t, { status: "implemented", effectiveness: "effective" })); },
  residual() { const r = risks.find((x) => x.id === ui.risk), s = Math.max(r.severity_organization, r.severity_individuals, r.severity_society); approve("update_risk", [r.id, `residual likelihood: → 1`, `residual severity: → ${s}`, `current score: ${cur(r)} → ${s}`], () => { Object.assign(r, { residual_likelihood: 1, residual_severity: s }); if (r.status === "accepted") endAcceptance(r); }); },
  accept() { const r = risks.find((x) => x.id === ui.risk), ex = $("#exc")?.value.trim(); if (cur(r) > crit.acceptance_threshold && !ex) { log("accept_risk", `Refused: score ${cur(r)} is above the threshold of ${crit.acceptance_threshold}. Treat the risk further or give a reason.`); $("#exc").focus(); return false; } approve("accept_risk", [`${r.id} ${r.title}`, `accepted score: ${cur(r)}`, `accepted by: ${CEO}`, ...(ex ? [`exception: ${ex}`] : [])], () => {
    const n = cur(r); Object.assign(r, { status: "accepted", accepted_by: CEO, acceptance_rationale: ex ? `Exception: ${ex}` : "Within the threshold." });
    acceptances.unshift({ id: next("ACC", acceptances), risk_id: r.id, accepted_by: CEO, accepted_at: plus(0), accepted_score: n, threshold: crit.acceptance_threshold, rationale: ex ? "Accepted with an exception." : "Within the threshold.", exception_justification: ex || null, ended_at: null });
  }); },
  soaNew() { soa.version++; soa.status = "draft"; const used = new Map(); risks.forEach((r) => r.treatments.forEach((t) => t.controls.forEach((c) => used.set(c, [...(used.get(c) ?? []), r.id])))); soa.entries.forEach((e) => { if (used.has(e.control_id)) Object.assign(e, { applicable: true, basis: "risk_treatment", justification: `Needed to treat ${used.get(e.control_id).join(", ")}.` }); const g = gap.find((x) => x.requirement_id === e.control_id); if (g.status !== "not_applicable") e.implementation_status = g.status; }); log("generate_soa", "New draft. Earlier decisions were carried over."); },
  soaOk() { approve("approve_soa", [`Version ${soa.version}: draft → approved`, `approved by: ${CEO}`, `included: ${soa.entries.filter((e) => e.applicable).length}`, `excluded: ${soa.entries.filter((e) => !e.applicable).map((e) => e.control_id).join(", ") || "none"}`], () => (soa.status = "approved")); },
  policy() { approve("approve_document", ["DOC-001 Artificial Intelligence Policy", "status: draft → approved", `approved by: ${CEO}`], () => (ui.policyOk = true)); },
  pack() { const ns = findings.filter((f) => f.type.endsWith("nonconformity")).length; Object.assign(review.text, { previous_actions: "First review, so there are no earlier actions.", context_changes: `${systems.length} AI systems in use.`, interested_party_changes: "One applicant asked for an explanation of a low ranking (INC-001).", nonconformities: `${ns} nonconformities; ${findings.flatMap((f) => f.corrective_actions).filter((c) => c.status !== "closed").length} actions still open.`, monitoring_results: `Clause score ${score(gap.filter((g) => !g.requirement_id.startsWith("A.")))}%, control score ${score(gap.filter((g) => g.requirement_id.startsWith("A.")))}%. ${risks.filter((r) => cur(r) > crit.acceptance_threshold).length} risks above threshold. ${S.objectives[0].title}: ${S.objectives[0].current_value}, target ${S.objectives[0].target}.`, audit_results: audits.filter((a) => a.conclusion).map((a) => a.conclusion).join(" "), improvement_opportunities: findings.filter((f) => !f.type.endsWith("nonconformity")).map((f) => f.description).join(" ") || "None recorded." }); log("get_review_pack", "Seven inputs filled. Decisions are left to you."); },
  carDone() { const c = findings.find((f) => f.id === ui.find).corrective_actions.at(-1); approve("update_corrective_action", [c.id, "status: open → implemented"], () => (c.status = "implemented")); },
  csvFix() { ui.csv[ui.csvKind] = (ui.csv[ui.csvKind] ?? CSV[ui.csvKind].sample).replace("C.2.5;C.2.1,6,", "C.2.5;C.2.1,4,").replace("Bookkeeping,customer,", "Bookkeeping,user,").replace("5.2,not_applicable,We are a small company", "5.2,partial,Draft is with the CEO"); ui.csvResult = null; log("import_csv", "The wrong row is corrected. Try the import again."); },
  csvGo() {
    const k = ui.csvKind, r = checkCsv(k, $("#csv").value); ui.csv[k] = $("#csv").value; ui.csvResult = r;
    if (r.errors.length) return log("import_csv", "Refused. Nothing was imported.");
    approve("import_csv", [`import: ${r.records.length} ${CSV[k].name.toLowerCase()}`, ...r.records.map((o) => Object.values(o).slice(0, k === "gap_statuses" ? 3 : 1).filter(Boolean).join(" · "))], () => {
      for (const o of r.records) {
        if (k === "risks") risks.push({ ...o, id: next("RISK", risks), status: "open", treatments: [] });
        else if (k === "ai_systems") systems.push({ jurisdictions: [], uses_personal_data: false, ...o, id: next("SYS", systems), resources: [], ia: "missing" });
        else Object.assign(gap.find((g) => g.requirement_id === o.requirement_id), { status: o.status, notes: o.notes || null });
      }
      r.done = r.records.length;
    });
  },
  revOk() { approve("complete_management_review", ["status: planned → completed", `improvements: ${review.text.improvement_decision}`, `changes: ${review.text.aims_change_decision}`], () => (review.done = true)); },
};
const NAV = {
  Overview: { ready: "Readiness" },
  Explore: { inv: "AI inventory", impact: "Impact assessment", gap: "Gap assessment", risk: "Risk register", soa: "Applicability (SoA)", fw: "Related frameworks", policy: "Policy generator", tools: "Tools explorer" },
  Operations: { procs: "Procedures", audit: "Internal audit", review: "Management review", improve: "Improvement plan", evidence: "Evidence", csv: "CSV import", gov: "Risk governance" },
  Info: { res: "Resources", start: "Install" },
};
function render() {
  const f = document.activeElement?.dataset?.k, pos = document.activeElement?.selectionStart;
  $("#nav").innerHTML = Object.entries(NAV).map(([g, items]) => `<h2>${g}</h2>${Object.entries(items).map(([k, t]) => `<button data-go="${k}" data-k="n${k}" ${k === ui.view ? 'aria-current="page"' : ""}>${t}</button>`).join("")}`).join("");
  $("#main").innerHTML = V[ui.view]();
  if (f) { const el = $(`[data-k="${CSS.escape(f)}"]`); el?.focus({ preventScroll: true }); if (pos != null && el?.setSelectionRange) try { el.setSelectionRange(pos, pos); } catch {} }
}
/** A changed score cancels the acceptance but keeps it in the history. */
function endAcceptance(r) {
  Object.assign(r, { status: "open", accepted_by: null });
  const a = acceptances.find((x) => x.risk_id === r.id && !x.ended_at);
  if (a) Object.assign(a, { ended_at: plus(0), end_reason: a.accepted_score === cur(r) ? "Risk scored again" : `Score changed from ${a.accepted_score} to ${cur(r)}` });
}
const refreshStale = (e) => { const r = risks.find((x) => x.id === ui.risk); const k = e.dataset.range; r[k] = +e.value; r.residual_likelihood = r.residual_severity = null; if (r.status === "accepted") { endAcceptance(r); log("update_risk", "Score changed, so the acceptance was cancelled."); } };
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-go],[data-act],[data-sys],[data-risk],[data-tpl],[data-find],[data-ev],[data-res],[data-fw]"); if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.go) { if (d.go === "org") return; ui.view = d.go; $("#log").textContent = ""; render(); scrollTo(0, 0); $("#main").focus({ preventScroll: true }); const n = $("nav [aria-current]"); n.parentElement.scrollLeft = n.offsetLeft - 20; return; }
  if (d.sys) ui.sys = d.sys; else if (d.risk) { ui.risk = d.risk; if (ui.view !== "risk") { ui.view = "risk"; render(); return scrollTo(0, 0); } }
  else if (d.tpl) ui.tpl[d.view] = d.tpl; else if (d.ev) ui.ev = d.ev; else if (d.res) ui.res = d.res; else if (d.fw) { ui.fw = d.fw; if (ui.fwRegion !== "all" && frameworks.find((x) => x.id === d.fw).region !== ui.fwRegion) ui.fwRegion = "all"; }
  else if (d.find) { ui.find = d.find; if (ui.view !== "improve") { ui.view = "improve"; render(); return $("#detail").scrollIntoView({ block: "center" }); } }
  else if (d.act) { A[d.act](); if ($("#dlg").open || d.act === "accept" || d.act === "change") return; }
  render();
});
document.addEventListener("change", (e) => {
  const t = e.target, d = t.dataset;
  if (d.bind) { ui[d.bind] = t.value; if (d.bind === "csvKind") ui.csvResult = null; }
  else if (d.range) refreshStale(t);
  else if (d.num) ui[d.num] = +t.value;
  else if (d.gap) { gap.find((g) => g.requirement_id === d.gap).status = t.value; log("update_gap_assessment", `${d.gap}: ${STAT[t.value].toLowerCase()}.`); }
  else if (d.soa) { const x = soa.entries.find((s) => s.control_id === d.soa); x.applicable = t.checked; x.basis = "decision"; x.justification = ""; log("update_soa_entries", `${d.soa}: now give a justification for this decision.`); }
  else if (d.ia) draftOf(ui.iaSys)[d.ia] = t.value.trim();
  else if (d.just) soa.entries.find((s) => s.control_id === d.just).justification = t.value;
  else return;
  // Leaving a text field is usually a click on a button; redrawing would remove that button mid-click.
  if (!t.matches("textarea, input:not([type=checkbox], [type=range])")) render();
});
document.addEventListener("input", (e) => {
  const t = e.target, d = t.dataset;
  // Redrawing would interrupt a drag, so only the label moves until the slider is released.
  if (t.type === "range") { const n = t.previousSibling; n.data = n.data.replace(/\d+/, t.value); }
  else if ("csv" in d) ui.csv[ui.csvKind] = t.value;
  else if ("q" in d) { ui.q = t.value; render(); } else if ("org" in d) { S.org.name = t.value; render(); } else if ("owner" in d) { ui.owner = t.value; render(); }
  else if (d.ia) { draftOf(ui.iaSys)[d.ia] = t.value; render(); } else if (d.rev) { review.text[d.rev] = t.value; render(); }
  else if (d.just) { soa.entries.find((s) => s.control_id === d.just).justification = t.value; const u = soa.entries.some((x) => !x.justification?.trim()); $('[data-act="soaOk"]').disabled = u; }
});
const F = {
  fwf(o) { const f = frameworks.find((x) => x.id === (ui.fwRegion === "all" || frameworks.find((y) => y.id === ui.fw).region === ui.fwRegion ? ui.fw : frameworks.find((y) => y.region === ui.fwRegion).id)); approve("set_framework_decision", [f.name, `decision: ${DEC[f.decision].toLowerCase()} → ${DEC[o.decision].toLowerCase()}`, `reason: ${o.reason}`, `decided by: ${o.decided_by}`], () => { f.decision = o.decision; }); return false; },
  impf(o) { const adv = o.effect === "adverse"; draftOf(ui.iaSys).impacts.push({ ...o, likelihood: adv ? +o.likelihood : null, severity: adv ? +o.severity : null }); log("add_impacts", "Impact added."); },
  trtf(o) { risks.find((r) => r.id === ui.risk).treatments.push({ id: next("TRT", risks.flatMap((r) => r.treatments)), risk_id: ui.risk, option: "mitigate", description: o.description, controls: [o.control], status: "planned" }); log("add_risk_treatment", "Treatment planned."); },
  findf(o) { const a = ui.view === "audit" && audits.find((x) => x.status !== "completed"); if (a) a.status = "in_progress"; const f = { source: "audit", ...o, ...(a && { audit_id: a.id }), id: next("FND", findings), corrective_actions: [] }; findings.push(f); ui.find = f.id; log("record_finding", `${f.id} recorded.${isNc(f) ? " It needs a corrective action." : ""}`); },
  actf(o) { findings.find((f) => f.id === ui.find).corrective_actions.push({ ...o, id: next("CAR", findings.flatMap((f) => f.corrective_actions)), status: "open" }); log("create_corrective_action", "Action added."); },
  closef(o) { const c = findings.find((f) => f.id === ui.find).corrective_actions.at(-1); if (same(o.verified_by, c.owner)) { log("update_corrective_action", "Refused: someone other than the owner must verify that it worked."); return false; } approve("update_corrective_action", [c.id, "status: implemented → closed", `result: ${o.effectiveness_result}`, `verified by: ${o.verified_by}`], () => Object.assign(c, o, { status: "closed" })); return false; },
  audf({ requirement_id, ...o }) { audits.push({ ...o, id: next("AUD", audits), requirement_ids: [requirement_id], status: "planned" }); log("create_audit", "Audit planned."); },
  audok(o) { const a = audits.find((x) => x.status !== "completed"), n = findings.filter((f) => f.audit_id === a.id).length; approve("complete_audit", [`${a.id}: ${nice(a.status).toLowerCase()} → completed`, `findings: ${n}`, `conclusion: ${o.conclusion}`], () => Object.assign(a, o, { status: "completed", completed_on: plus(0) })); return false; },
  evf({ requirement_id, ...o }) { const e = { ...o, id: next("EVD", evidence), requirement_ids: [requirement_id], collected_on: plus(0), verification: "pending" }; evidence.push(e); ui.ev = e.id; log("register_evidence", `${e.id} registered. It counts once someone else has checked it.`); },
  verf(o) { const e = evidence.find((x) => x.id === ui.ev); if (same(o.verified_by, e.collected_by)) { log("verify_evidence", "Refused: the reviewer must be a different person from the collector."); return false; } approve("verify_evidence", [e.id, `result: ${o.result}`, `verified by: ${o.verified_by}`, `checked: ${o.notes}`], () => Object.assign(e, { verification: o.result, verified_by: o.verified_by, verification_notes: o.notes })); return false; },
  critf({ approved_by, ...o }) {
    const n = Object.fromEntries(Object.entries(o).map(([k, v]) => [k, +v]));
    if (!(n.low_max < n.medium_max && n.medium_max < n.high_max)) { log("set_risk_criteria", "Refused: the bands must increase from low to high."); return false; }
    const d = Object.entries(n).filter(([k, v]) => v !== crit[k]); if (!d.length && approved_by === crit.approved_by) { log("set_risk_criteria", "Nothing would change."); return false; }
    approve("set_risk_criteria", [...d.map(([k, v]) => `${nice(k).toLowerCase()}: ${crit[k]} → ${v}`), `approved by: ${approved_by}`, "Levels of all risks are recalculated."], () => Object.assign(crit, n, { approved_by })); return false;
  },
};
// A handler returns false when it refused or opened the approval dialog; what was typed then stays in place.
document.addEventListener("submit", (e) => { e.preventDefault(); if (F[e.target.id](Object.fromEntries(new FormData(e.target))) !== false) render(); });
render();
// Embedded viewers often block native form submission, so the button raises the event itself.
document.addEventListener("click", (e) => {
  const b = e.target.closest("main form button:not([data-go])");
  if (!b) return;
  e.preventDefault();
  if (b.form.reportValidity()) b.form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
});
