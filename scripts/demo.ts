/**
 * End-to-end demo: drives the built server through a real MCP client over stdio
 * for a fictitious company, then copies the exported reports to samples/.
 * The script stands in for the human approver. Run: npm run build && npm run demo
 */
import { execFileSync } from "node:child_process";
import { chmodSync, copyFileSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";
import { ElicitRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { CONTROLS } from "../src/catalog.js";
import { addMonths, today } from "../src/db.js";

const root = fileURLToPath(new URL("..", import.meta.url)), entry = join(root, "dist/index.js"), samples = join(root, "samples");
const env = { ...process.env, ISO42001_HOME: mkdtempSync(join(tmpdir(), "aims-demo-")) } as Record<string, string>;
env.ISO42001_API_KEY = /aims_[\w-]+/.exec(execFileSync(process.execPath, [entry, "init"], { env, encoding: "utf8" }))![0];

let approvals = 0;
const client = new Client({ name: "demo", version: "1" }, { capabilities: { elicitation: {} } });
client.setRequestHandler(ElicitRequestSchema, async (r) => {
  if (++approvals === 1) console.log(`\n── Example approval dialog ──\n${r.params.message}\n─────────────────────────────\n`);
  return { action: "accept", content: { approve: true } };
});
await client.connect(new StdioClientTransport({ command: process.execPath, args: [entry], env, stderr: "ignore" }));
const call = async (name: string, args: object = {}): Promise<any> => {
  const r = (await client.callTool({ name, arguments: args as Record<string, unknown> })) as { isError?: boolean; content: { text: string }[] };
  if (r.isError) throw new Error(`${name}: ${r.content[0].text}`);
  return JSON.parse(r.content[0].text);
};
const tools = (await client.listTools()).tools;
console.log(`${tools.length} tools, about ${Math.round(JSON.stringify(tools).length / 4 / 1000)}k tokens of definitions`);

const CEO = "Priya Nair, CEO", AIMS = "Daniel Okafor, AI Governance Lead", ML = "Sofia Marin, Head of ML", OPS = "Liam Chen, Support Director";
const d = (months: number) => addMonths(today(), months);

await call("set_organization_profile", {
  name: "Northwind Talent Inc. (fictitious)", jurisdictions: ["Canada (Ontario)", "European Union"],
  scope: "Development, provision and use of AI systems for recruitment software and internal operations at Northwind Talent Inc., Toronto, including the cloud services that host them.",
  ai_roles: ["provider", "developer", "user"],
  context_issues: ["Customers ask for proof of fairness in hiring tools", "EU customers bring EU AI Act obligations for recruitment AI", "Heavy reliance on one LLM vendor", "Small ML team"],
  interested_parties: [{ party: "Job applicants", needs: "Fair treatment, privacy, an explanation and a way to object" }, { party: "Employer customers", needs: "Accurate, lawful tools with clear documentation" }, { party: "Regulators", needs: "Lawful processing and transparency" }, { party: "Employees", needs: "Clear rules and a safe way to raise concerns" }],
  top_management: CEO, aims_manager: AIMS, other_roles: [{ role: "Head of ML", person: "Sofia Marin" }, { role: "Privacy Officer", person: "Hannah Weiss" }],
});
await call("set_risk_criteria", { acceptance_threshold: 6, approved_by: CEO });

await call("register_ai_system", { name: "RankRight", description: "Scores and ranks CVs against a job description for employer customers.", intended_use: "Help recruiters decide which applications to read first. Every application stays visible to the recruiter.", foreseeable_misuse: "Rejecting applicants automatically below a score, or using it for jobs or countries it was not validated for.",
  org_roles: ["provider", "developer"], lifecycle_stage: "operation", owner: ML, model_type: "Fine-tuned text embedding model with gradient boosted ranking", automation_level: "recommends", human_oversight: "A recruiter reviews all applications. Scores are shown with the main factors.", uses_personal_data: true, affected_parties: "Job applicants, recruiters", jurisdictions: ["Canada (Ontario)", "European Union"], eu_ai_act_class: "high_risk_annex_iii" });
await call("register_ai_system", { name: "Internal writing assistant", description: "Third-party LLM chat used by staff to draft and summarize text.", intended_use: "Drafting and summarizing internal documents. No customer or applicant data.", foreseeable_misuse: "Pasting applicant CVs into the tool, or sending unchecked drafts to customers.",
  org_roles: ["user"], lifecycle_stage: "operation", owner: OPS, supplier: "Example LLM vendor", model_type: "Third-party large language model", automation_level: "assists_human", human_oversight: "The author checks every output before use.", uses_personal_data: false, affected_parties: "Employees, readers of the documents", jurisdictions: ["Canada (Ontario)"], eu_ai_act_class: "minimal_risk" });
for (const r of [
  { system_id: "SYS-001", type: "data", name: "Historic applications 2021–2025", description: "De-identified CVs with recruiter shortlisting outcomes", origin: "Three customers, under contract", owner: ML, licence_or_legal_basis: "Customer agreements with a de-identification clause", contains_personal_data: true, quality_notes: "Workers over 50 are under-represented; mostly English CVs", retention: "36 months" },
  { system_id: "SYS-001", type: "tooling", name: "Embedding model v3", description: "Open-weight base model, fine-tuned in house", origin: "Public model hub", owner: ML },
  { system_id: "SYS-001", type: "computing", name: "Cloud GPU cluster", description: "Training and inference, Canadian region", owner: ML },
  { system_id: "SYS-001", type: "human", name: "ML team", description: "Two ML engineers and one data analyst", owner: ML },
  { system_id: "SYS-002", type: "tooling", name: "Vendor chat, enterprise plan", description: "Hosted LLM; vendor states that inputs are not used for training", origin: "Example LLM vendor", owner: OPS },
]) await call("add_ai_resource", r);

await call("create_impact_assessment", { system_id: "SYS-001", assessor: ML, trigger: "planned_review", context: "Used by employers in Canada and the EU to order applications. Applicants usually do not choose to be ranked and may not know about it." });
await call("add_impacts", { assessment_id: "IA-001", impacts: [
  { stakeholder: "individuals", affected_party: "Applicants ranked low", dimension: "fairness", scenario: "intended_use", effect: "adverse", description: "A suitable person is read late or never because the CV format or wording is unusual.", likelihood: 4, severity: 4, mitigation: "Keep all applications visible; prompt recruiters to sample low-ranked CVs." },
  { stakeholder: "individuals", affected_party: "All applicants", dimension: "transparency", scenario: "intended_use", effect: "adverse", description: "Applicants do not know that a ranking tool is used and cannot question it.", likelihood: 4, severity: 3, mitigation: "Supply notice text and an objection route to customers." },
  { stakeholder: "groups", affected_party: "Applicants over 50 and people with career breaks", dimension: "fairness", scenario: "intended_use", effect: "adverse", description: "Under-representation in training data can lower their scores as a group.", likelihood: 3, severity: 5, mitigation: "Subgroup testing at each release, with a limit on selection rate differences." },
  { stakeholder: "groups", affected_party: "Applicants for jobs where it was not validated", dimension: "human_rights", scenario: "foreseeable_misuse", effect: "adverse", description: "An employer rejects everyone below a cut-off score without review.", likelihood: 3, severity: 5, mitigation: "Block automatic rejection in the product and forbid it in the contract." },
  { stakeholder: "society", affected_party: "Labour market", dimension: "economy", scenario: "intended_use", effect: "adverse", description: "Many employers using the same ranking could shut the same people out repeatedly.", likelihood: 2, severity: 4, mitigation: "Monitor selection patterns across customers each year." },
  { stakeholder: "individuals", affected_party: "Applicants", dimension: "economy", scenario: "intended_use", effect: "beneficial", description: "Faster replies when there are many applications." },
] });
await call("approve_impact_assessment", { assessment_id: "IA-001", approved_by: CEO, conclusion: "proceed_with_conditions", conditions: "Block automatic rejection before the next EU release." });

const risk = (o: object) => call("create_risk", o);
await risk({ title: "Lower scores for older applicants", description: "Skewed training data leads to systematically lower ranking of applicants over 50.", system_id: "SYS-001", impact_id: "IMP-003", risk_source: "C.3.4", affected_objectives: ["C.2.5", "C.2.3"], likelihood: 3, severity_organization: 4, severity_individuals: 5, severity_society: 3, owner: ML });
await risk({ title: "Customers reject automatically by score", description: "Customers use the score as a cut-off without human review.", system_id: "SYS-001", impact_id: "IMP-004", risk_source: "C.3.3", affected_objectives: ["C.2.1", "C.2.5"], likelihood: 3, severity_organization: 4, severity_individuals: 5, severity_society: 3, owner: ML });
await risk({ title: "Ranking quality drifts unnoticed", description: "Job titles and CV styles change after training and nobody measures the effect.", system_id: "SYS-001", risk_source: "C.3.6", affected_objectives: ["C.2.8", "C.2.6"], likelihood: 4, severity_organization: 3, severity_individuals: 3, severity_society: 1, owner: ML });
await risk({ title: "Applicant data pasted into the writing assistant", description: "Staff enter CV content into a tool that is not approved for personal data.", system_id: "SYS-002", risk_source: "C.3.6", affected_objectives: ["C.2.7", "C.2.10"], likelihood: 3, severity_organization: 3, severity_individuals: 3, severity_society: 1, owner: OPS });
const treat = (risk_id: string, description: string, controls: string[], owner: string, months: number) => call("add_risk_treatment", { risk_id, option: "mitigate", description, controls, owner, due_date: d(months) });
await treat("RISK-001", "Test each release by age group and career pattern; block release beyond the agreed difference", ["A.6.2.4", "A.7.4", "A.5.4"], ML, 1);
await treat("RISK-002", "Remove the cut-off option, change contract terms and add recruiter guidance", ["A.8.2", "A.9.4", "A.10.2", "A.10.4"], ML, 2);
await treat("RISK-003", "Monthly drift report with thresholds and an owner on call", ["A.6.2.6", "A.6.2.8"], ML, 2);
await treat("RISK-004", "Acceptable use policy, training and data loss prevention rule", ["A.9.2", "A.4.6", "A.10.3"], OPS, 1);
await call("accept_risk", { risk_id: "RISK-004", accepted_by: CEO, rationale: "The tool stays available while training runs.", exception_justification: "Temporary: until the data loss prevention rule is tested." });
await call("update_risk_treatment", { treatment_id: "TRT-004", status: "implemented", effectiveness: "effective", effectiveness_notes: "DLP test: 20 of 20 sample CVs blocked. 100% of staff completed training." });
await call("update_risk", { risk_id: "RISK-004", residual_likelihood: 1, residual_severity: 3 });
await call("accept_risk", { risk_id: "RISK-004", accepted_by: CEO, rationale: "Controls tested and residual score is within the threshold." });

await call("create_gap_assessment", { name: "ISO/IEC 42001 baseline", assessor: AIMS });
const set = (status: string, ids: string, notes?: string) => call("update_gap_assessment", { assessment_id: "GAP-001", items: ids.split(" ").map((requirement_id) => ({ requirement_id, status, notes })) });
await set("implemented", "4.1 4.2 4.3 5.1 5.3 6.1.1 7.1 A.3.2 A.4.2 A.4.3 A.4.4 A.4.5 A.4.6 A.5.3 A.5.4 A.5.5 A.9.2");
await set("partial", "4.4 5.2 6.1.2 6.1.3 6.1.4 7.2 7.3 7.5.1 8.1 8.2 8.4 A.2.2 A.5.2 A.6.1.3 A.6.2.2 A.6.2.3 A.6.2.4 A.7.2 A.7.3 A.7.4 A.8.2 A.10.3", "Done in practice, but not fully documented or not applied everywhere.");
await set("not_implemented", "6.2 6.3 7.4 7.5.2 7.5.3 8.3 9.1 9.2.1 9.2.2 9.3.1 9.3.2 9.3.3 10.1 10.2 A.2.3 A.2.4 A.3.3 A.6.1.2 A.6.2.5 A.6.2.6 A.6.2.7 A.6.2.8 A.7.5 A.7.6 A.8.3 A.8.4 A.8.5 A.9.3 A.9.4 A.10.2 A.10.4");
const scope = (framework_id: string, decision: string, reason: string) => call("set_framework_decision", { framework_id, decision, reason, decided_by: CEO, review_date: d(12) });
await scope("eu_ai_act", "in_scope", "Employers in the EU use RankRight to rank job applicants.");
await scope("ca_pipeda", "in_scope", "RankRight and our own HR work use personal information in Canada.");
await scope("ca_on_hiring", "in_scope", "We have 46 staff and hire in Ontario. Customers who use RankRight there must also disclose it.");
await scope("ca_genai_code", "out_of_scope", "We do not develop advanced generative AI.");
await scope("nist_ai_rmf", "in_scope", "Two customers ask for it in their supplier questionnaires.");
await scope("owasp_llm", "in_scope", "The writing assistant is built on a large language model.");
await scope("eu_content_code", "watching", "RankRight does not generate content. Check again if the writing assistant is offered to customers.");
const soa = await call("generate_soa", { assessment_id: "GAP-001" });
const why: Record<string, string> = { "A.2": "Sets management direction required by clause 5.2.", "A.3": "Clear accountability is needed because three teams share the AI work.", "A.4": "We cannot assess risks and impacts without knowing what each system depends on.", "A.5": "RankRight affects access to work, so impacts on people must be assessed.", "A.6": "We develop and operate RankRight ourselves.", "A.7": "We train on historic application data with known gaps.", "A.8": "Customers and applicants need information and a way to report problems.", "A.9": "Staff and customers both use AI systems in scope.", "A.10": "We depend on an LLM vendor and supply employer customers." };
await call("update_soa_entries", { soa_id: "SOA-001", entries: soa.undecided_controls.map((control_id: string) => ({ control_id, applicable: true, justification: why[CONTROLS.find((c) => c.id === control_id)!.area], responsible: control_id.startsWith("A.6") || control_id.startsWith("A.7") ? ML : AIMS })) });
await call("approve_soa", { soa_id: "SOA-001", approved_by: CEO });

await call("create_objective", { title: "Fair ranking across age groups", kind: "responsible_development", annex_c_ref: "C.2.5", system_id: "SYS-001", measure: "Largest difference in shortlist rate between age groups", target: "5 percentage points or less", current_value: "9 points", actions: "Rebalance training data, add subgroup release gate", resources: "One analyst for 8 weeks", owner: ML, due_date: d(4), evaluation_method: "Release test report, checked by the AIMS manager" });
await call("register_evidence", { title: "AI awareness training completion", location: "https://intranet.example/training/ai-2026", requirement_ids: ["7.2", "7.3", "A.4.6"], collected_by: OPS, collected_on: today(), valid_until: d(12) });
await call("verify_evidence", { evidence_id: "EVD-001", verified_by: AIMS, result: "accepted", notes: "Compared the export with the HR staff list; 46 of 46 complete." });
await call("register_evidence", { title: "RankRight validation report, release 4.2", description: "Overall results only", location: "https://intranet.example/ml/validation-4-2", requirement_ids: ["A.6.2.4"], system_id: "SYS-001", collected_by: ML, collected_on: today() });
await call("log_incident", { kind: "external_report", system_id: "SYS-001", title: "Applicant asked why she was ranked low", description: "An applicant with a career break asked an employer customer for an explanation. The customer could not give one.", severity: "medium", occurred_on: today() });
await call("create_audit", { title: "RankRight life cycle and impact", scope: "Impact assessment, validation and monitoring of RankRight", requirement_ids: ["6.1.4", "8.4", "A.5.2", "A.6.2.4", "A.6.2.6"], lead_auditor: "Marc Dubois, external auditor", independence_statement: "External contractor with no role in building or running RankRight.", planned_date: today() });
await call("record_finding", { source: "audit", audit_id: "AUD-001", type: "minor_nonconformity", requirement_id: "A.6.2.6", description: "RankRight is in operation without a defined monitoring plan.", objective_evidence: "No plan could be shown. The Head of ML confirmed that checks are made when customers complain." });
await call("record_finding", { source: "audit", audit_id: "AUD-001", type: "observation", requirement_id: "A.6.2.4", description: "Validation reports show averages only.", objective_evidence: "Reports for the last three releases contain no results by group." });
await call("create_corrective_action", { finding_id: "FND-001", root_cause: "The release process ends at deployment and gives nobody responsibility for monitoring.", action: "Add a monitoring gate to the life cycle procedure and assign an owner per system.", owner: ML, due_date: d(2) });
await call("record_finding", { source: "incident", incident_id: "INC-001", type: "improvement_opportunity", requirement_id: "A.8.2", description: "Give customers a plain-language explanation of the main ranking factors to pass on to applicants.", objective_evidence: "INC-001: a customer could not explain a low ranking." });
await call("create_corrective_action", { finding_id: "FND-003", root_cause: "User information was written for recruiters only.", action: "Publish an applicant notice and a one-page explanation of ranking factors.", owner: OPS, due_date: d(3) });
await call("update_corrective_action", { action_id: "CAR-002", status: "implemented" });
await call("complete_audit", { audit_id: "AUD-001", completed_on: today(), conclusion: "The impact assessment process works and covers people outside the company. Operational monitoring does not yet meet requirements." });
await call("generate_document", { template: "ai_policy", owner: AIMS });
await call("generate_document", { template: "ai_system_card", owner: ML, system_id: "SYS-001" });

rmSync(samples, { recursive: true, force: true }); mkdirSync(samples);
for (const [report, record_id, format, name] of [
  ["soa", undefined, "md", "statement-of-applicability.md"], ["soa", undefined, "csv", "statement-of-applicability.csv"], ["risk_register", undefined, "csv", "ai-risk-register.csv"], ["ai_inventory", undefined, "csv", "ai-system-inventory.csv"],
  ["impact_assessment", "IA-001", "md", "impact-assessment.md"], ["gap_assessment", "GAP-001", "md", "gap-assessment.md"], ["framework_coverage", "eu_ai_act", "md", "eu-ai-act-coverage.md"], ["audit_report", "AUD-001", "md", "internal-audit-report.md"], ["document", "DOC-001", "md", "ai-policy-draft.md"], ["document", "DOC-002", "md", "ai-system-card-draft.md"],
] as const) copyFileSync((await call("export_report", { report, format, ...(record_id && { record_id }) })).path, join(samples, name));
for (const f of readdirSync(samples)) chmodSync(join(samples, f), 0o644);

// Real records for the interactive page (npm run site).
const ids = async (name: string) => (await call(name)).items.map((x: any) => x.id as string);
const each = async (name: string, key: string) => Promise.all((await ids(name)).map((x: string) => call(name, { [key]: x })));
writeFileSync(join(root, "site/snapshot.json"), JSON.stringify({
  org: await call("get_organization_profile"), systems: await each("list_ai_systems", "system_id"), assessments: await each("list_impact_assessments", "assessment_id"),
  risks: await each("list_risks", "risk_id"), gap: (await call("list_gap_assessments", { assessment_id: "GAP-001" })).requirements, soa: await call("get_soa"), frameworks: (await call("list_frameworks")).items,
  audits: await each("list_audits", "audit_id"), findings: (await call("list_findings")).items, acceptances: (await call("list_risk_acceptances")).items, criteria: (await call("list_risks", { risk_id: "RISK-001" })).criteria,
  resources: [...(await client.listResources()).resources.map((r) => ({ uri: r.uri, description: r.description })), ...(await client.listResourceTemplates()).resourceTemplates.map((r) => ({ uri: r.uriTemplate, description: r.description }))],
  prompts: (await client.listPrompts()).prompts.map((p) => ({ name: p.name, description: p.description })), evidence: (await call("list_evidence")).items, objectives: (await call("list_objectives")).items, tools,
}, null, 1));

const r = await call("check_readiness");
console.log(`Readiness: ${r.passed}/${r.total} record checks met. Not met:`);
for (const c of r.not_met) console.log(`  ${c.clause.padEnd(11)} ${c.check}: ${c.detail}`);
console.log("Audit log:", await call("verify_audit_log"));
console.log(`Approvals asked: ${approvals}. Samples written to samples/`);
await client.close();
rmSync(env.ISO42001_HOME, { recursive: true, force: true });
