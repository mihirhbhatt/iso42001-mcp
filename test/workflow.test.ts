import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { CONTROLS } from "../src/catalog.js";
import { openDb, today } from "../src/db.js";
import { IMPACTS, ORG, RISK, SYSTEM, setup } from "./helpers.js";

type S = Awaited<ReturnType<typeof setup>>;
const fails = async (s: S, name: string, args: object, re: RegExp) => { await assert.rejects(s.call(name, args), re); };

async function approvedAssessment(s: S) {
  await s.call("create_impact_assessment", { system_id: "SYS-001", assessor: "Kim Roe", trigger: "new_system", context: "Hiring" });
  const { items } = (await s.call("list_impact_assessments"));
  await s.call("add_impacts", { assessment_id: items[0].id, impacts: IMPACTS });
  return s.call("approve_impact_assessment", { assessment_id: items[0].id, approved_by: "Ann Lee", conclusion: "proceed" });
}

test("impact assessment: coverage, independence, immutability, change trigger", async () => {
  const s = await setup();
  await s.call("register_ai_system", SYSTEM);
  await s.call("create_impact_assessment", { system_id: "SYS-001", assessor: "Kim Roe", trigger: "new_system", context: "Hiring" });
  await fails(s, "add_impacts", { assessment_id: "IA-001", impacts: [{ ...IMPACTS[0], severity: undefined }] }, /need likelihood and severity/);
  await s.call("add_impacts", { assessment_id: "IA-001", impacts: [IMPACTS[0]] });
  const ok = { assessment_id: "IA-001", approved_by: "Ann Lee", conclusion: "proceed" };
  await fails(s, "approve_impact_assessment", ok, /no entry for groups; no entry for society; no foreseeable_misuse/);
  await s.call("add_impacts", { assessment_id: "IA-001", impacts: IMPACTS.slice(1) });
  await fails(s, "approve_impact_assessment", { ...ok, approved_by: "kim  ROE, Head of AI" }, /different person/);
  const r = await s.call("approve_impact_assessment", ok);
  assert.deepEqual(r.adverse_impacts_not_yet_in_risk_register, ["IMP-001", "IMP-002"]);
  await fails(s, "add_impacts", { assessment_id: "IA-001", impacts: IMPACTS }, /immutable/);

  const state = async () => (await s.call("list_ai_systems", { system_id: "SYS-001" })).impact_assessment.state;
  assert.equal(await state(), "current");
  // A draft begun before the change must not satisfy it when approved afterwards.
  await s.call("create_impact_assessment", { system_id: "SYS-001", assessor: "Kim Roe", trigger: "planned_review", context: "old" });
  await s.call("add_impacts", { assessment_id: "IA-002", impacts: IMPACTS });
  await s.call("update_ai_system", { system_id: "SYS-001", significant_change: "New model" });
  assert.equal(await state(), "outdated_by_change");
  await s.call("approve_impact_assessment", { ...ok, assessment_id: "IA-002" });
  assert.equal(await state(), "outdated_by_change");
  await approvedAssessment(s);
  assert.equal(await state(), "current");
});

test("risk: severity takes the worst case; residual and acceptance rules hold", async () => {
  const s = await setup();
  await s.call("register_ai_system", SYSTEM);
  const r = (await s.call("create_risk", { ...RISK, system_id: "SYS-001" })).record;
  assert.deepEqual([r.inherent_score, r.inherent_level, r.within_appetite], [20, "critical", false]);
  await fails(s, "accept_risk", { risk_id: "RISK-001", accepted_by: "Ann Lee", rationale: "x" }, /exceeds the acceptance threshold/);
  await fails(s, "add_risk_treatment", { risk_id: "RISK-001", option: "mitigate", description: "x", owner: "Kim Roe", due_date: "2027-01-31" }, /at least one control/);
  await fails(s, "add_risk_treatment", { risk_id: "RISK-001", option: "mitigate", description: "x", controls: ["A.1.1"], owner: "Kim Roe", due_date: "2027-01-31" }, /not an Annex A control/);
  await s.call("add_risk_treatment", { risk_id: "RISK-001", option: "mitigate", description: "Subgroup tests", controls: ["A.6.2.4", "A.7.4"], owner: "Kim Roe", due_date: "2027-01-31" });
  const residual = { risk_id: "RISK-001", residual_likelihood: 1, residual_severity: 5 };
  await fails(s, "update_risk", residual, /verified as effective/);
  await s.call("update_risk_treatment", { treatment_id: "TRT-001", status: "implemented", effectiveness: "effective", effectiveness_notes: "Selection rates within 3 points" });
  await s.call("update_risk", residual);
  const a = await s.call("accept_risk", { risk_id: "RISK-001", accepted_by: "Ann Lee", rationale: "Reviewed" });
  assert.deepEqual([a.record.status, a.record.accepted_score], ["accepted", 5]);
  const back = await s.call("update_risk_treatment", { treatment_id: "TRT-001", effectiveness: "ineffective", effectiveness_notes: "Retest failed" });
  assert.match(back.consequence, /withdrawn/);
  const now = (await s.call("list_risks", { risk_id: "RISK-001" })).risk;
  assert.deepEqual([now.status, now.current_score, now.accepted_by], ["open", 20, null]);
});

test("gap assessment and SoA: clauses cannot be excluded, nothing is assumed, approval locks", async () => {
  const s = await setup();
  await s.call("create_risk", RISK);
  await s.call("add_risk_treatment", { risk_id: "RISK-001", option: "mitigate", description: "x", controls: ["A.7.4", "A.7.4"], owner: "Kim Roe", due_date: "2027-01-31" });
  await s.call("create_gap_assessment", { name: "Baseline", assessor: "Bo Day" });
  const up = (requirement_id: string, status: string, notes?: string) => ({ assessment_id: "GAP-001", items: [{ requirement_id, status, notes }] });
  await fails(s, "update_gap_assessment", up("6.1.4", "not_applicable", "n/a"), /cannot be not_applicable/);
  await fails(s, "update_gap_assessment", up("A.7.6", "not_applicable"), /explain/);
  await s.call("update_gap_assessment", up("A.7.6", "not_applicable", "We do not prepare data"));
  await s.call("update_gap_assessment", up("5.2", "implemented"));
  const g = await s.call("update_gap_assessment", up("4.3", "partial", "Draft scope"));
  assert.equal(g.summary.clauses.implementation_score_pct, 75);
  assert.deepEqual(g.summary.implemented_without_verified_evidence, ["5.2"]);
  assert.equal(g.summary.controls.implementation_score_pct, null);

  const soa = await s.call("generate_soa", { assessment_id: "GAP-001" });
  assert.equal(soa.undecided_controls.length, 36);
  await fails(s, "approve_soa", { soa_id: "SOA-001", approved_by: "Ann Lee" }, /Undecided/);
  await fails(s, "update_soa_entries", { soa_id: "SOA-001", entries: [{ control_id: "A.7.4", applicable: false, justification: "no" }] }, /used to treat risks/);
  await s.call("update_soa_entries", { soa_id: "SOA-001", entries: soa.undecided_controls.map((control_id: string) => ({ control_id, applicable: true, justification: "Needed" })) });
  const ap = await s.call("approve_soa", { soa_id: "SOA-001", approved_by: "Ann Lee" });
  assert.deepEqual([ap.included, ap.excluded.length], [37, 1]);
  await fails(s, "update_soa_entries", { soa_id: "SOA-001", entries: [{ control_id: "A.2.2", applicable: true, justification: "x" }] }, /immutable/);
  await s.call("add_custom_control", { control_id: "ORG-1", title: "Red team", description: "Yearly" });
  assert.deepEqual((await s.call("generate_soa", { assessment_id: "GAP-001" })).undecided_controls, ["ORG-1"]); // decisions carry over

  const road = await s.call("generate_roadmap", { assessment_id: "GAP-001", weeks: 12, start_date: "2027-01-04" });
  assert.equal(road.phases.at(-1).end, "2027-03-29");
  assert.deepEqual(road.phases.flatMap((p: any) => p.items.map((i: any) => i.requirement_id)), ["4.3"]);
  const csv = readFileSync((await s.call("export_report", { report: "soa", format: "csv" })).path, "utf8");
  assert.equal(csv.trim().split("\r\n").length, CONTROLS.length + 2);
});

test("evidence, incidents and corrective actions need independent or complete closure", async () => {
  const s = await setup();
  await s.call("register_evidence", { title: "Training log", location: "https://x", requirement_ids: ["7.2"], collected_by: "Kim Roe", collected_on: today() });
  await fails(s, "register_evidence", { title: "x", location: "y", requirement_ids: ["A.8.1"], collected_by: "Kim Roe", collected_on: today() }, /not a known/);
  await fails(s, "verify_evidence", { evidence_id: "EVD-001", verified_by: "KIM ROE (HR)", result: "accepted", notes: "x" }, /different person/);
  await s.call("verify_evidence", { evidence_id: "EVD-001", verified_by: "Bo Day", result: "accepted", notes: "Sampled 5" });
  assert.equal((await s.call("list_evidence", { gaps_only: true })).count, 69);

  await s.call("log_incident", { kind: "concern", title: "Odd scores", description: "Lower for gaps in CV", severity: "medium" });
  await fails(s, "update_incident", { incident_id: "INC-001", status: "closed" }, /root_cause, resolution, communication_decision/);
  await fails(s, "update_incident", { incident_id: "INC-001", status: "closed", root_cause: "a", resolution: "b", communication_decision: "c" }, /regulator/);

  await s.call("record_finding", { source: "incident", incident_id: "INC-001", type: "minor_nonconformity", requirement_id: "A.7.4", description: "No check", objective_evidence: "None on file" });
  await s.call("create_corrective_action", { finding_id: "FND-001", root_cause: "No criteria", action: "Define them", owner: "Kim Roe", due_date: "2027-02-01" });
  await fails(s, "update_corrective_action", { action_id: "CAR-001", status: "closed", effectiveness_result: "ok", verified_by: "Bo Day" }, /implemented before closing/);
  await s.call("update_corrective_action", { action_id: "CAR-001", status: "implemented" });
  await fails(s, "update_corrective_action", { action_id: "CAR-001", status: "closed", effectiveness_result: "ok", verified_by: "Kim Roe" }, /other than the owner/);
  await s.call("update_corrective_action", { action_id: "CAR-001", status: "closed", effectiveness_result: "ok", verified_by: "Bo Day" });
  assert.equal((await s.call("list_findings", { open_only: true })).count, 0);
});

test("every template renders cleanly; markers block approval; approved edits are versioned", async () => {
  const s = await setup();
  await fails(s, "generate_document", { template: "ai_policy", owner: "Bo Day" }, /organization profile first/);
  await s.call("set_organization_profile", ORG);
  await s.call("register_ai_system", SYSTEM);
  for (const t of (await s.call("list_templates")).items) {
    const r = await s.call("generate_document", { template: t.key, owner: "Bo Day", ...(t.per_system && { system_id: "SYS-001" }) });
    assert.ok(!/\{\{|\}\}|undefined|\[object/.test(r.record.content), t.key);
    assert.match(r.record.content, /^# /);
  }
  const docs = (await s.call("list_documents")).items, policy = docs.find((d: any) => d.template === "ai_policy");
  await fails(s, "approve_document", { document_id: policy.id, approved_by: "Ann Lee" }, /Complete these first/);
  const { to_complete } = await s.call("list_documents", { document_id: policy.id });
  await s.call("update_document", { document_id: policy.id, replacements: to_complete.map((find: string) => ({ find, replace: "Done." })), change_summary: "Filled in" });
  await s.call("approve_document", { document_id: policy.id, approved_by: "Ann Lee" });
  await s.call("update_document", { document_id: policy.id, replacements: [{ find: "Done.", replace: "Changed." }], change_summary: "Edit" });
  const d = await s.call("list_documents", { document_id: policy.id });
  assert.deepEqual([d.document.version, d.document.status, d.document.approved_by, d.earlier_versions.length], [2, "draft", null, 1]);
});

test("management review needs every input; audits lock", async () => {
  const s = await setup();
  await s.call("create_management_review", { title: "Q4", review_date: today(), chair: "Ann Lee", attendees: ["Bo Day"] });
  await s.call("record_review_items", { review_id: "MR-001", items: [{ category: "audit_results", content: "None" }] });
  await fails(s, "complete_management_review", { review_id: "MR-001", completed_on: today() }, /Missing: previous_actions/);
  await s.call("create_audit", { title: "A1", scope: "All", requirement_ids: ["5.2"], lead_auditor: "Jo Fox", independence_statement: "External", planned_date: today() });
  const f = { source: "audit", audit_id: "AUD-001", type: "major_nonconformity", requirement_id: "5.2", description: "No policy", objective_evidence: "None shown" };
  await s.call("record_finding", f);
  await s.call("complete_audit", { audit_id: "AUD-001", conclusion: "Not effective", completed_on: today() });
  await fails(s, "record_finding", f, /completed/);
  const r = await s.call("check_readiness");
  assert.ok(r.not_met.some((c: any) => c.check === "No open major nonconformities" && c.detail === "FND-001"));
  assert.ok(r.met.some((c: any) => c.clause === "9.2"));
});

test("CSV import is all or nothing", async () => {
  const s = await setup();
  const head = "name,description,intended_use,org_roles,lifecycle_stage,owner,automation_level,uses_personal_data,jurisdictions,eu_ai_act_class";
  const good = 'Chatbot,"Answers, politely",Support,provider;developer,operation,Kim Roe,assists_human,yes,Canada;EU,undetermined';
  await fails(s, "import_csv", { kind: "ai_systems", csv: `${head}\n${good}\nBad,x,y,robot,operation,Kim Roe,assists_human,yes,Canada,undetermined` }, /Nothing imported.*Row 3: org_roles/);
  await fails(s, "import_csv", { kind: "ai_systems", csv: `${head}\n${good}\n${good}` }, /Row 3: "Chatbot" already exists/);
  assert.equal((await s.call("list_ai_systems")).count, 0);
  const r = await s.call("import_csv", { kind: "ai_systems", csv: `${head}\n${good}` });
  assert.deepEqual([r.imported, r.records[0].id, r.records[0].org_roles], [1, "SYS-001", ["provider", "developer"]]);
});

test("resources and prompts are served", async () => {
  const s = await setup();
  const r = await s.client.readResource({ uri: "iso42001://control/A.5.2" });
  assert.match((r.contents[0] as { text: string }).text, /impact assessment process/);
  assert.equal((await s.client.listPrompts()).prompts.length, 7);
  const p = await s.client.getPrompt({ name: "assess_ai_impact", arguments: { system: "SYS-009" } });
  assert.match((p.messages[0].content as { text: string }).text, /SYS-009/);
});

test("acceptance history survives score changes and cannot be rewritten", async () => {
  const s = await setup();
  await s.call("create_risk", RISK);
  await s.call("accept_risk", { risk_id: "RISK-001", accepted_by: "Ann Lee", rationale: "Pilot only", exception_justification: "Ends in March" });
  let [a] = (await s.call("list_risk_acceptances", { risk_id: "RISK-001" })).items;
  assert.deepEqual([a.id, a.accepted_score, a.threshold, a.above_threshold, a.ended_at], ["ACC-001", 20, 6, true, null]);
  await s.call("update_risk", { risk_id: "RISK-001", likelihood: 1 });
  await s.call("accept_risk", { risk_id: "RISK-001", accepted_by: "Ann Lee", rationale: "Low now" });
  const h = (await s.call("list_risk_acceptances")).items;
  assert.deepEqual(h.map((x: any) => [x.id, x.end_reason]), [["ACC-002", null], ["ACC-001", "Score changed from 20 to 5"]]);
  assert.equal((await s.call("list_risk_acceptances", { state: "active" })).count, 1);
  assert.throws(() => s.db.prepare("DELETE FROM risk_acceptances").run(), /permanent/);
  assert.throws(() => s.db.prepare("UPDATE risk_acceptances SET accepted_by='X' WHERE id='ACC-002'").run(), /permanent/);
});

test("version 1 databases upgrade and keep existing acceptances", async () => {
  const s = await setup();
  await s.call("create_risk", { ...RISK, likelihood: 1 });
  await s.call("accept_risk", { risk_id: "RISK-001", accepted_by: "Ann Lee", rationale: "Fine" });
  const path = s.db.name;
  s.db.exec("DROP TABLE risk_acceptances; DROP TABLE framework_decisions; DELETE FROM counters WHERE prefix='ACC'"); s.db.pragma("user_version=1"); s.db.close();
  const up = await setup({ db: openDb(path, "b".repeat(64)) });
  assert.deepEqual((await up.call("list_risk_acceptances")).items.map((x: any) => [x.id, x.accepted_by, x.accepted_score, x.threshold]), [["ACC-001", "Ann Lee", 5, null]]);
  await up.call("update_risk", { risk_id: "RISK-001", likelihood: 2 });
  await up.call("accept_risk", { risk_id: "RISK-001", accepted_by: "Ann Lee", rationale: "x", exception_justification: "y" });
  assert.equal((await up.call("list_risk_acceptances")).items[0].id, "ACC-002");
});

test("gap statuses import from CSV with the same rules as single updates", async () => {
  const s = await setup();
  await s.call("create_gap_assessment", { name: "Base", assessor: "Bo Day" });
  const imp = (rows: string) => ({ kind: "gap_statuses", assessment_id: "GAP-001", csv: `requirement_id,status,notes\n${rows}` });
  await fails(s, "import_csv", imp("4.1,implemented,\n4.2,not_applicable,No\nA.2.2,partial,\nA.9.9,implemented,\n4.1,partial,x"), /4 row.*Row 3: 4.2.*Row 4: A.2.2: explain.*Row 5: "A.9.9".*Row 6: 4.1 appears twice/);
  await fails(s, "import_csv", { kind: "gap_statuses", csv: "requirement_id,status\n4.1,implemented" }, /needs assessment_id/);
  assert.equal((await s.call("import_csv", imp("4.1,implemented,\nA.2.2,partial,Draft"))).imported, 2);
  const g = await s.call("list_gap_assessments", { assessment_id: "GAP-001" });
  assert.deepEqual(g.requirements.filter((r: any) => r.status !== "not_assessed").map((r: any) => r.requirement_id), ["4.1", "A.2.2"]);
});

test("evidence documents fill from system records and need their facts before approval", async () => {
  const s = await setup();
  await s.call("set_organization_profile", ORG);
  await s.call("register_ai_system", SYSTEM);
  await s.call("create_risk", { ...RISK, system_id: "SYS-001" });
  await s.call("add_risk_treatment", { risk_id: "RISK-001", option: "mitigate", description: "Subgroup tests", controls: ["A.6.2.4"], owner: "Kim Roe", due_date: "2027-01-31" });
  const keys = (await s.call("list_templates")).items.filter((t: any) => t.kind === "evidence");
  assert.equal(keys.length, 6);
  for (const t of keys) {
    const d = await s.call("generate_document", { template: t.key, owner: "Kim Roe", ...(t.per_system && { system_id: "SYS-001" }) });
    assert.ok(d.to_complete.length && !/\{\{|undefined/.test(d.record.content), t.key);
    if (t.key === "evidence_risk_treatment") assert.match(d.record.content, /TRT-001 \| RISK-001 \| Subgroup tests/);
    await fails(s, "approve_document", { document_id: d.record.id, approved_by: "Ann Lee" }, /Complete these first/);
  }
});

test("frameworks: decisions are approved and kept, coverage follows the gap assessment", async () => {
  const s = await setup();
  await s.call("set_organization_profile", { ...ORG, jurisdictions: ["Canada (Ontario)", "Germany"] });
  const all = await s.call("list_frameworks");
  assert.deepEqual(all.undecided_in_your_regions, ["eu_ai_act", "ca_pipeda", "ca_on_hiring", "ca_genai_code", "ca_privacy_genai", "ca_on_principles", "ca_on_hria", "ca_dgsi_101", "en_18286", "eu_content_code"]);
  assert.deepEqual(all.undecided_public_sector_only, ["ca_on_edsta", "ca_fed_adm", "ca_on_directive"]);
  assert.ok((await s.call("list_frameworks", { region: "Canada", binding_only: true })).items.every((f: any) => f.id !== "ca_on_edsta" && f.id !== "ca_mb_public_ai"));
  assert.ok((await s.call("list_frameworks", { region: "Canada" })).not_mapped.some((x: any) => /C-36/.test(x.name)));
  const preview = await s.raw("set_framework_decision", { framework_id: "au_guidance", decision: "in_scope", reason: "Sydney office", decided_by: "Ann Lee" });
  assert.equal(preview.data.status, "preview");
  assert.equal((await s.call("get_framework_coverage")).count, 0);
  await s.call("set_framework_decision", { framework_id: "au_guidance", decision: "in_scope", reason: "Sydney office", decided_by: "Ann Lee" });
  assert.equal((await s.call("get_framework_coverage")).items[0].summary.not_assessed, 6);
  await s.call("create_gap_assessment", { name: "Base", assessor: "Bo Day" });
  await s.call("update_gap_assessment", { assessment_id: "GAP-001", items: ["9.1", "A.6.2.4", "A.6.2.6", "7.4"].map((requirement_id) => ({ requirement_id, status: "implemented" })) });
  const c = await s.call("get_framework_coverage", { framework_id: "au_guidance" });
  assert.deepEqual([c.items[4].state, c.items[3].state, c.items[3].still_open], ["iso_part_done", "partly_done", ["A.4.2", "A.8.2", "A.8.5"]]);
  await s.call("set_framework_decision", { framework_id: "au_guidance", decision: "out_of_scope", reason: "Office closed", decided_by: "Ann Lee" });
  assert.equal((await s.call("list_frameworks", { framework_id: "au_guidance" })).decision.reason, "Office closed");
  assert.match((await s.call("export_report", { report: "framework_coverage", record_id: "eu_ai_act" })).preview, /Framework coverage: EU AI Act/);
  await fails(s, "export_report", { report: "framework_coverage" }, /needs record_id with a framework ID/);
  const ctl = await s.call("list_controls", { control_id: "A.6.2.4" });
  assert.ok(ctl.related_frameworks.some((f: any) => f.framework_id === "owasp_llm" && f.items.includes("LLM01 Prompt injection")));
});
