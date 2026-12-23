import Mustache from "mustache";
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { z } from "zod";
import { toCsv, toMdTable } from "../csv.js";
import { type DB, type Row, addMonths, all, getMeta, insert, nextId, nowIso, patch, today } from "../db.js";
import { rule, tool } from "../engine.js";
import { criteria, date, id, impactAssessmentState, list, must, person, scoreRisk, text } from "./common.js";
import { gapRows, gapSummary, soaRows } from "./conformity.js";
import { FRAMEWORK_BY_ID } from "../frameworks.js";
import { coverage } from "./frameworks.js";
import { withActions } from "./operations.js";

const DIR = fileURLToPath(new URL("../../templates/", import.meta.url));
export interface Template { key: string; title: string; kind: string; requirements: string[]; per_system: boolean; body: string }
export const TEMPLATES: Map<string, Template> = new Map(readdirSync(DIR).filter((f) => f.endsWith(".md")).sort().map((f) => {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n([\s\S]*)$/.exec(readFileSync(join(DIR, f), "utf8"));
  if (!m) throw new Error(`Template ${f} has no front matter.`);
  const h = Object.fromEntries(m[1].split(/\r?\n/).map((l) => { const i = l.indexOf(":"); return [l.slice(0, i).trim(), l.slice(i + 1).trim()]; }));
  const key = f.slice(0, -3);
  return [key, { key, title: h.title, kind: h.kind, requirements: h.requirements.split(",").map((s) => s.trim()), per_system: h.per_system === "true", body: m[2].trim() + "\n" }];
}));

const TODO = /\[TO COMPLETE[^\]]*\]/g;
const todos = (content: string) => [...new Set(content.match(TODO) ?? [])];

function render(db: DB, t: Template, owner: string, systemId?: string): string {
  const org = getMeta<Row>(db, "org");
  rule(org, "Set the organization profile first (set_organization_profile).");
  const c = criteria(db);
  const system = systemId ? must(db, "ai_systems", systemId) : undefined;
  const resources = system ? all(db, "SELECT * FROM ai_resources WHERE system_id=? ORDER BY type,id", system.id) : [];
  const todo = (what: string) => `[TO COMPLETE: ${what}]`;
  return Mustache.render(t.body, {
    org: org.name, scope: org.scope, jurisdictions: org.jurisdictions.join(", "), ai_roles: org.ai_roles.join(", "), top_management: org.top_management, aims_manager: org.aims_manager,
    role_rows: org.other_roles.map((r: Row) => `| ${r.role} | ${r.person} |`).join("\n"), owner, today: today(), next_review: addMonths(today(), 12),
    criteria_note: c.approved_by ? `Approved by ${c.approved_by}.` : todo("approve risk criteria with set_risk_criteria; the values shown are defaults"),
    threshold: c.acceptance_threshold, low_max: c.low_max, medium_min: c.low_max + 1, medium_max: c.medium_max, high_min: c.medium_max + 1, high_max: c.high_max, critical_min: c.high_max + 1,
    scale: [1, 2, 3, 4, 5].map((n) => `| ${n} | ${c.likelihood_scale[n - 1]} | ${c.severity_scale[n - 1]} |`).join("\n"),
    ...(system && {
      sys: { ...system, org_roles: system.org_roles.join(", "), jurisdictions: system.jurisdictions.join(", ") || todo("jurisdictions"), supplier: system.supplier ?? "None recorded", model_type: system.model_type ?? todo("model type"),
        foreseeable_misuse: system.foreseeable_misuse ?? todo("foreseeable misuse"), human_oversight: system.human_oversight ?? todo("human oversight arrangements"), affected_parties: system.affected_parties ?? todo("affected parties"),
        automation_level: system.automation_level.replace(/_/g, " "), lifecycle_stage: system.lifecycle_stage.replace(/_/g, " "), eu_ai_act_class: system.eu_ai_act_class.replace(/_/g, " "), uses_personal_data: system.uses_personal_data ? "Yes" : "No" },
      resources: toMdTable(resources, ["id", "type", "name", "description", "origin", "owner"]),
      datasets: toMdTable(resources.filter((r) => r.type === "data"), ["id", "name", "description", "origin", "licence_or_legal_basis", "contains_personal_data", "quality_notes", "retention"]),
      sys_risks: toMdTable(all(db, "SELECT * FROM risks WHERE system_id=? AND status<>'closed' ORDER BY id", system.id).map((r) => scoreRisk(db, r)), ["id", "title", "current_level", "status"]),
      sys_treatments: toMdTable(all(db, "SELECT t.* FROM treatments t JOIN risks r ON r.id=t.risk_id WHERE r.system_id=? AND t.status<>'cancelled' ORDER BY t.id", system.id), ["id", "risk_id", "description", "controls", "status", "effectiveness"]),
      ia_state: (({ state, id: ia }) => `${state.replace(/_/g, " ")}${ia ? ` (${ia})` : ""}`)(impactAssessmentState(db, system)),
    }),
  }, {}, { escape: (s: unknown) => String(s) }).replace(/\n{3,}/g, "\n\n");
}

const RISK_COLS = ["id", "title", "system_id", "risk_source", "affected_objectives", "likelihood", "severity_organization", "severity_individuals", "severity_society", "inherent_score", "inherent_level", "residual_score", "residual_level", "owner", "status", "accepted_by", "acceptance_rationale", "treatments"];
const SYS_COLS = ["id", "name", "description", "intended_use", "org_roles", "lifecycle_stage", "owner", "supplier", "model_type", "automation_level", "uses_personal_data", "jurisdictions", "eu_ai_act_class", "impact_assessment"];
const SOA_COLS = ["control_id", "title", "applicable", "justification", "implementation_status", "responsible"];

/** Builds a table (CSV-able) or a Markdown report. */
function report(db: DB, kind: string, recordId?: string): { title: string; name: string; md: string; rows?: Row[]; cols?: string[] } {
  const org = getMeta<Row>(db, "org")?.name ?? "Organization name not set";
  const need = (p: string) => { rule(recordId && new RegExp(`^${p}-\\d+$`).test(recordId), `This export needs record_id, e.g. ${p}-001.`); return recordId; };
  const head = (t: string, extra = "") => `# ${t}\n\n**Organization:** ${org}  \n**Exported:** ${today()}  \n${extra}\n`;
  switch (kind) {
    case "soa": {
      const soa = recordId ? must(db, "soas", need("SOA")) : all(db, "SELECT * FROM soas ORDER BY version DESC LIMIT 1")[0];
      rule(soa, "No SoA yet. Use generate_soa.");
      const rows = soaRows(db, soa.id).map((r) => ({ ...r, applicable: r.applicable ?? "UNDECIDED" }));
      const t = "Statement of Applicability";
      return { title: t, name: `${soa.id}-statement-of-applicability`, rows, cols: SOA_COLS,
        md: head(t, `**Standard:** ISO/IEC 42001:2023  \n**Version:** ${soa.version} (${soa.status})  \n**Approved by:** ${soa.approved_by ? `${soa.approved_by}, ${soa.approved_at.slice(0, 10)}` : "Not approved"}\n`) + toMdTable(rows, SOA_COLS) + "\n" };
    }
    case "risk_register": {
      const rows = all(db, "SELECT * FROM risks ORDER BY id").map((r): Row => ({ ...scoreRisk(db, r), treatments: all(db, "SELECT * FROM treatments WHERE risk_id=? ORDER BY id", r.id).map((t) => `${t.id} ${t.option}: ${t.description} [${t.controls.join(" ")}] ${t.status}, due ${t.due_date}`) }));
      const t = "AI Risk Register and Treatment Plan";
      return { title: t, name: "ai-risk-register", rows, cols: RISK_COLS, md: head(t, `**Acceptance threshold:** ${criteria(db).acceptance_threshold} of 25\n`) + toMdTable(rows, RISK_COLS) + "\n" };
    }
    case "ai_inventory": {
      const rows = all(db, "SELECT * FROM ai_systems ORDER BY id").map((s) => ({ ...s, impact_assessment: impactAssessmentState(db, s).state }));
      return { title: "AI System Inventory", name: "ai-system-inventory", rows, cols: SYS_COLS, md: head("AI System Inventory") + toMdTable(rows, SYS_COLS) + "\n" };
    }
    case "gap_assessment": {
      const g = must(db, "gap_assessments", need("GAP")), rows = gapRows(db, g.id), s = gapSummary(db, g.id), cols = ["requirement_id", "title", "status", "notes"];
      const line = (n: string, x: Row) => `| ${n} | ${x.implemented} | ${x.partial} | ${x.not_implemented} | ${x.not_applicable} | ${x.not_assessed} | ${x.implementation_score_pct ?? "–"}${x.implementation_score_pct === null ? "" : "%"} |`;
      return { title: g.name, name: `${g.id}-gap-assessment`, rows, cols, md: head(g.name, `**Assessor:** ${g.assessor}\n`) +
        `## Summary\n\n| | Implemented | Partial | Not implemented | N/A | Not assessed | Score |\n|---|---|---|---|---|---|---|\n${line("Clauses 4–10", s.clauses)}\n${line("Annex A", s.controls)}\n\nScore: ${s.score_basis}\n\n**Implemented but without verified evidence:** ${s.implemented_without_verified_evidence.join(", ") || "none"}\n\n## Detail\n\n${toMdTable(rows, cols)}\n` };
    }
    case "impact_assessment": {
      const a = must(db, "impact_assessments", need("IA")), sys = must(db, "ai_systems", a.system_id), rows = all(db, "SELECT * FROM impacts WHERE assessment_id=? ORDER BY id", a.id);
      const cols = ["id", "stakeholder", "affected_party", "dimension", "scenario", "effect", "description", "likelihood", "severity", "mitigation"], t = `AI System Impact Assessment: ${sys.name}`;
      return { title: t, name: `${a.id}-impact-assessment`, rows, cols, md: head(t, `**System:** ${sys.id}  \n**Status:** ${a.status}  \n**Assessor:** ${a.assessor}  \n**Approved by:** ${a.approved_by ?? "Not approved"}  \n**Next review:** ${a.next_review_date ?? "–"}\n`) +
        `## Intended use\n\n${sys.intended_use}\n\n## Context\n\n${a.context}\n\n## Impacts\n\n${toMdTable(rows, cols)}\n\n## Conclusion\n\n${a.conclusion ? (a.conclusion[0].toUpperCase() + a.conclusion.slice(1)).replace(/_/g, " ") : "Pending approval"}${a.conditions ? `\n\nConditions: ${a.conditions}` : ""}\n` };
    }
    case "audit_report": {
      const a = must(db, "audits", need("AUD")), f = all(db, "SELECT * FROM findings WHERE audit_id=? ORDER BY id", a.id).map((x): Row => withActions(db, x));
      const cols = ["id", "type", "requirement_id", "description", "objective_evidence"], ca = f.flatMap((x) => x.corrective_actions as Row[]);
      return { title: a.title, name: `${a.id}-audit-report`, rows: f, cols, md: head(`Internal Audit Report: ${a.title}`, `**Status:** ${a.status}  \n**Lead auditor:** ${a.lead_auditor}  \n**Completed:** ${a.completed_on ?? "–"}\n`) +
        `## Scope\n\n${a.scope}\n\nRequirements: ${a.requirement_ids.join(", ")}\n\n## Auditor independence\n\n${a.independence_statement}\n\n## Findings\n\n${toMdTable(f, cols)}\n\n## Corrective actions\n\n${toMdTable(ca, ["id", "finding_id", "root_cause", "action", "owner", "due_date", "status", "effectiveness_result", "verified_by"])}\n\n## Conclusion\n\n${a.conclusion ?? "Pending"}\n` };
    }
    case "management_review": {
      const r = must(db, "reviews", need("MR")), rows = all(db, "SELECT * FROM review_items WHERE review_id=? ORDER BY id", r.id), cols = ["category", "content", "action_owner", "action_due"];
      return { title: r.title, name: `${r.id}-management-review`, rows, cols, md: head(`Management Review: ${r.title}`, `**Date:** ${r.review_date}  \n**Status:** ${r.status}  \n**Chair:** ${r.chair}  \n**Attendees:** ${r.attendees.join(", ")}\n`) + toMdTable(rows, cols) + "\n" };
    }
    case "framework_coverage": {
      const f = FRAMEWORK_BY_ID.get(recordId ?? "");
      rule(f, `This export needs record_id with a framework ID: ${[...FRAMEWORK_BY_ID.keys()].join(", ")}.`);
      const c = coverage(db, f), cols = ["item", "title", "state", "ISO 42001", "still_open", "extra_work"], rows = (c.items as Row[]).map((x) => ({ ...x, "ISO 42001": x.iso42001.length ? x.iso42001 : "None", still_open: x.still_open.length ? x.still_open : "–", state: x.state.replace(/_/g, " ").replace("iso", "ISO").replace("ISO42001", "ISO 42001") }));
      return { title: `Framework coverage: ${f.name}`, name: `framework-${f.id.replace(/_/g, "-")}`, rows, cols, md: head(`Framework coverage: ${f.name}`, `**Issued by:** ${f.publisher}  \n**Status of the framework:** ${f.status}  \n**Based on:** ${c.gap_assessment ?? "no gap assessment yet"}\n`) +
        `“ISO part done” means the linked ISO/IEC 42001 requirements are implemented. It does not mean this framework is met. The mapping is a working aid, not an official crosswalk or legal advice.\n\n${toMdTable(rows, cols)}\n` };
    }
    default: {
      const d = must(db, "documents", need("DOC"));
      return { title: d.title, name: `${d.id}-v${d.version}-${d.template.replace(/_/g, "-")}`, md: `${d.content.trimEnd()}\n\n---\n\n${d.id} · Version ${d.version} · ${d.status}${d.approved_by ? ` · Approved by ${d.approved_by} on ${d.approved_at.slice(0, 10)}` : ""}\n` };
    }
  }
}

export const documentTools = [
  tool({
    name: "list_templates", role: "viewer", kind: "read", description: "List the policy, procedure, record and evidence templates and the requirements each supports.", shape: {},
    run: () => list([...TEMPLATES.values()].map(({ body: _b, ...t }) => t)),
  }),
  tool({
    name: "generate_document", role: "analyst", kind: "write",
    description: "Create a draft policy, procedure, record or evidence document from a template, filled with organization and AI system data. Facts the server does not know become [TO COMPLETE: …] markers: ask the user about them, do not make them up. Once an evidence document is approved, register it with register_evidence.",
    shape: { template: z.enum([...TEMPLATES.keys()] as [string, ...string[]]), owner: person, system_id: id("SYS").optional().describe("Required for per-system templates") },
    run: ({ template, owner, system_id }, { db }) => {
      const t = TEMPLATES.get(template)!;
      rule(!t.per_system || system_id, `${template} is written per AI system. Pass system_id.`);
      rule(t.per_system || !system_id, `${template} is organization-wide. Leave out system_id.`);
      const content = render(db, t, owner, system_id), at = nowIso();
      const title = system_id ? `${t.title}: ${must(db, "ai_systems", system_id).name}` : t.title;
      return { record: insert(db, "documents", { id: nextId(db, "DOC"), template, kind: t.kind, title, system_id, version: 1, status: "draft", content, owner, requirement_ids: t.requirements, created_at: at, updated_at: at }), to_complete: todos(content) };
    },
  }),
  tool({
    name: "update_document", role: "analyst", kind: "write", gated: true,
    description: "Replace a document's content, or fill markers with replacements. Editing an approved document archives that version and starts a new draft version.",
    shape: { document_id: id("DOC"), content: text(100_000).optional().describe("Full new Markdown content"),
      replacements: z.array(z.strictObject({ find: text(2000), replace: z.string().max(20_000) })).max(60).optional().describe("Exact text replacements; each must match once or more"), change_summary: text(500) },
    run: ({ document_id, content, replacements, change_summary }, { db }) => {
      const before = must(db, "documents", document_id);
      rule(Boolean(content) !== Boolean(replacements?.length), "Pass either content or replacements.");
      let next = content ?? before.content;
      for (const r of replacements ?? []) { rule(next.includes(r.find), `Text not found: "${r.find.slice(0, 80)}"`); next = next.split(r.find).join(r.replace); }
      const approved = before.status === "approved";
      if (approved) insert(db, "document_versions", { document_id, version: before.version, content: before.content, change_summary, approved_by: before.approved_by, approved_at: before.approved_at, archived_at: nowIso() });
      const { record } = patch(db, "documents", before, { content: next, ...(approved && { version: before.version + 1, status: "draft", approved_by: null, approved_at: null }) });
      const { content: _c, ...meta } = record;
      return { record: meta, change_summary, ...(replacements ? { replacements } : { new_content: next }), still_to_complete: todos(next) };
    },
  }),
  tool({
    name: "approve_document", role: "admin", kind: "write", gated: true,
    description: "Approve a document. Fails while [TO COMPLETE] markers remain.",
    shape: { document_id: id("DOC"), approved_by: person, next_review_date: date.optional().describe("Default: 12 months from today") },
    run: ({ document_id, approved_by, next_review_date }, { db }) => {
      const before = must(db, "documents", document_id), open = todos(before.content);
      rule(before.status === "draft", `${document_id} is already ${before.status}.`);
      rule(!open.length, `Complete these first: ${open.join(" ")}`);
      const next = next_review_date ?? addMonths(today(), 12);
      rule(next > today(), "next_review_date must be in the future.");
      const { record, changes } = patch(db, "documents", before, { status: "approved", approved_by, approved_at: nowIso(), next_review_date: next });
      const { content: _c, ...meta } = record;
      return { record: meta, changes };
    },
  }),
  tool({
    name: "list_documents", role: "viewer", kind: "read", description: "List documents with status and review dates. Pass document_id for the content and version history.",
    shape: { document_id: id("DOC").optional() },
    run: ({ document_id }, { db }) => {
      if (document_id) { const d = must(db, "documents", document_id); return { document: d, to_complete: todos(d.content), earlier_versions: all(db, "SELECT version,change_summary,approved_by,approved_at,archived_at FROM document_versions WHERE document_id=? ORDER BY version", document_id) }; }
      return list(all(db, "SELECT * FROM documents ORDER BY id").map(({ content, ...d }): Row => ({ ...d, open_markers: todos(content).length, review_overdue: d.status === "approved" && d.next_review_date < today() })));
    },
  }),
  tool({
    name: "export_report", role: "analyst", kind: "write",
    description: "Save an audit-ready file (Markdown, or CSV for tables) to the server's exports folder and return its path. Exported files are plain text, outside the encrypted database.",
    shape: { report: z.enum(["soa", "risk_register", "ai_inventory", "gap_assessment", "impact_assessment", "audit_report", "management_review", "framework_coverage", "document"]), record_id: z.string().max(20).optional().describe("Needed for all but ai_inventory and risk_register; soa defaults to the latest"), format: z.enum(["md", "csv"]).default("md") },
    run: ({ report: kind, record_id, format }, { db, exportsDir }) => {
      const r = report(db, kind, record_id);
      rule(format === "md" || r.rows, "Documents can only be exported as md.");
      const content = format === "csv" ? toCsv(r.rows!, r.cols!) : r.md;
      mkdirSync(exportsDir, { recursive: true, mode: 0o700 });
      const path = join(exportsDir, `${r.name}-${today()}.${format}`);
      writeFileSync(path, content, { mode: 0o600 });
      return { path, bytes: Buffer.byteLength(content), title: r.title, preview: content.slice(0, 1500) + (content.length > 1500 ? "\n…" : "") };
    },
  }),
];
