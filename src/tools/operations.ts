import { z } from "zod";
import { REVIEW_INPUTS, REVIEW_OUTPUTS } from "../catalog.js";
import { type DB, type Row, all, insert, nextId, nowIso, patch, today } from "../db.js";
import { rule, tool, verifyAudit } from "../engine.js";
import { checkRequirement, date, id, impactAssessmentState, list, must, objectiveRef, person, samePerson, scoreRisk, text } from "./common.js";
import { gapSummary } from "./conformity.js";

const count = (rows: Row[], key: string) => rows.reduce<Record<string, number>>((m, r) => ((m[r[key]] = (m[r[key]] ?? 0) + 1), m), {});
export const withActions = (db: DB, f: Row) => ({ ...f, corrective_actions: all(db, "SELECT * FROM corrective_actions WHERE finding_id=? ORDER BY id", f.id) });

export const operationsTools = [
  // ── Objectives ──
  tool({
    name: "create_objective", role: "analyst", kind: "write",
    description: "Add a measurable AI objective (6.2), or one for responsible development (A.6.1.2) or use (A.9.3), with its plan.",
    shape: {
      title: text(200), kind: z.enum(["organizational", "responsible_development", "responsible_use"]), annex_c_ref: objectiveRef.optional(), system_id: id("SYS").optional(),
      measure: text(500), target: text(300), current_value: text(300).optional(), actions: text().describe("What will be done"), resources: text(1000), owner: person, due_date: date, evaluation_method: text(1000),
    },
    run: (a, { db }) => {
      if (a.system_id) must(db, "ai_systems", a.system_id);
      const t = nowIso();
      return { record: insert(db, "objectives", { id: nextId(db, "OBJ"), ...a, status: "active", created_at: t, updated_at: t }) };
    },
  }),
  tool({
    name: "update_objective", role: "analyst", kind: "write", gated: true,
    description: "Record progress on an AI objective or change its plan.",
    shape: { objective_id: id("OBJ"), current_value: text(300).optional(), target: text(300).optional(), actions: text().optional(), owner: person.optional(), due_date: date.optional(), status: z.enum(["active", "achieved", "missed", "cancelled"]).optional() },
    run: ({ objective_id, ...a }, { db }) => {
      const before = must(db, "objectives", objective_id);
      rule(a.status !== "achieved" || a.current_value || before.current_value, "Record current_value before marking an objective achieved.");
      return patch(db, "objectives", before, a);
    },
  }),
  tool({
    name: "list_objectives", role: "viewer", kind: "read", description: "List AI objectives and flag overdue ones.", shape: {},
    run: (_a, { db }) => list(all(db, "SELECT * FROM objectives ORDER BY id").map((o) => ({ ...o, overdue: o.status === "active" && o.due_date < today() }))),
  }),

  // ── Incidents, concerns, external reports ──
  tool({
    name: "log_incident", role: "analyst", kind: "write",
    description: "Log an AI incident, an internal concern (A.3.3) or an external report of adverse impact (A.8.3). For concerns, leave out the reporter's identity unless they agreed to be named.",
    shape: { kind: z.enum(["incident", "concern", "external_report"]), system_id: id("SYS").optional(), title: text(200), description: text(4000), severity: z.enum(["low", "medium", "high", "critical"]), occurred_on: date.optional(), reported_by: text(120).optional() },
    run: (a, { db }) => {
      if (a.system_id) must(db, "ai_systems", a.system_id);
      const t = nowIso();
      return { record: insert(db, "incidents", { id: nextId(db, "INC"), ...a, status: "open", regulator_reporting: "undetermined", created_at: t, updated_at: t }),
        next_steps: ["Decide on communication to users (A.8.4)", "Determine whether a regulator must be told; deadlines can be short", "Consider record_finding if a requirement was not met"] };
    },
  }),
  tool({
    name: "update_incident", role: "analyst", kind: "write", gated: true,
    description: "Progress or close an incident or concern. Closing needs a root cause, a resolution, a communication decision and a determined regulator-reporting status.",
    shape: { incident_id: id("INC"), status: z.enum(["open", "investigating", "resolved", "closed"]).optional(), severity: z.enum(["low", "medium", "high", "critical"]).optional(), root_cause: text().optional(), resolution: text().optional(),
      communication_decision: text().optional().describe("Who was or was not informed, when and why (A.8.4)"), regulator_reporting: z.enum(["undetermined", "not_required", "required_pending", "reported"]).optional() },
    run: ({ incident_id, ...a }, { db }) => {
      const before = must(db, "incidents", incident_id), after = { ...before, ...Object.fromEntries(Object.entries(a).filter(([, v]) => v !== undefined)) };
      if (after.status === "closed") {
        const missing = ["root_cause", "resolution", "communication_decision"].filter((k) => !after[k]);
        rule(!missing.length, `Cannot close yet. Missing: ${missing.join(", ")}.`);
        rule(["not_required", "reported"].includes(after.regulator_reporting), "Cannot close while regulator reporting is undetermined or pending.");
      }
      return patch(db, "incidents", before, a);
    },
  }),
  tool({
    name: "list_incidents", role: "viewer", kind: "read", description: "List incidents, concerns and external reports.",
    shape: { system_id: id("SYS").optional(), open_only: z.boolean().default(false) },
    run: ({ system_id, open_only }, { db }) => list(all(db, "SELECT * FROM incidents WHERE (?1 IS NULL OR system_id=?1) AND (?2=0 OR status<>'closed') ORDER BY id DESC", system_id ?? null, Number(open_only))),
  }),

  // ── Internal audit, findings, corrective action ──
  tool({
    name: "create_audit", role: "admin", kind: "write",
    description: "Plan an internal audit (9.2).",
    shape: { title: text(200), scope: text(), requirement_ids: z.array(z.string().max(20)).min(1).max(80).describe("Clauses and controls to be audited"), lead_auditor: person, independence_statement: text(1000).describe("Why the auditor is objective for this scope"), planned_date: date },
    run: (a, { db }) => {
      checkRequirement(db, a.requirement_ids);
      const t = nowIso();
      return { record: insert(db, "audits", { id: nextId(db, "AUD"), ...a, status: "planned", created_at: t, updated_at: t }) };
    },
  }),
  tool({
    name: "complete_audit", role: "admin", kind: "write", gated: true,
    description: "Complete an audit with the auditor's conclusion. Locks it to new findings.",
    shape: { audit_id: id("AUD"), conclusion: text(4000), completed_on: date },
    run: ({ audit_id, ...a }, { db }) => {
      const before = must(db, "audits", audit_id);
      rule(before.status !== "completed", `${audit_id} is already completed.`);
      rule(a.completed_on <= today(), "completed_on cannot be in the future.");
      return { ...patch(db, "audits", before, { ...a, status: "completed" }), findings: count(all(db, "SELECT type FROM findings WHERE audit_id=?", audit_id), "type") };
    },
  }),
  tool({
    name: "list_audits", role: "viewer", kind: "read", description: "List audits. Pass audit_id for one with its findings and corrective actions.",
    shape: { audit_id: id("AUD").optional() },
    run: ({ audit_id }, { db }) => audit_id
      ? { audit: must(db, "audits", audit_id), findings: all(db, "SELECT * FROM findings WHERE audit_id=? ORDER BY id", audit_id).map((f) => withActions(db, f)) }
      : list(all(db, "SELECT * FROM audits ORDER BY planned_date DESC,id DESC")),
  }),
  tool({
    name: "record_finding", role: "analyst", kind: "write",
    description: "Record a nonconformity, observation or improvement opportunity from an audit, incident, management review or monitoring (10.1, 10.2).",
    shape: { source: z.enum(["audit", "incident", "management_review", "monitoring", "other"]), audit_id: id("AUD").optional(), incident_id: id("INC").optional(),
      type: z.enum(["major_nonconformity", "minor_nonconformity", "observation", "improvement_opportunity"]), requirement_id: z.string().max(20), description: text(), objective_evidence: text().describe("What was seen, sampled or stated") },
    run: (a, { db }) => {
      checkRequirement(db, [a.requirement_id]);
      rule(a.source !== "audit" || a.audit_id, "Audit findings need an audit_id.");
      rule(a.source !== "incident" || a.incident_id, "Incident findings need an incident_id.");
      if (a.audit_id) {
        const au = must(db, "audits", a.audit_id);
        rule(au.status !== "completed", `${a.audit_id} is completed. Record this under another source or audit.`);
        if (au.status === "planned") patch(db, "audits", au, { status: "in_progress" });
      }
      if (a.incident_id) must(db, "incidents", a.incident_id);
      const t = nowIso();
      return { record: insert(db, "findings", { id: nextId(db, "FND"), ...a, created_at: t, updated_at: t }), ...(a.type.endsWith("nonconformity") && { next_step: "create_corrective_action" }) };
    },
  }),
  tool({
    name: "create_corrective_action", role: "analyst", kind: "write",
    description: "Raise a corrective or improvement action for a finding, with its root cause.",
    shape: { finding_id: id("FND"), root_cause: text(), correction: text().optional().describe("Immediate fix, if any"), action: text().describe("Action that addresses the cause"), owner: person, due_date: date },
    run: (a, { db }) => {
      must(db, "findings", a.finding_id);
      const t = nowIso();
      return { record: insert(db, "corrective_actions", { id: nextId(db, "CAR"), ...a, status: "open", created_at: t, updated_at: t }) };
    },
  }),
  tool({
    name: "update_corrective_action", role: "analyst", kind: "write", gated: true,
    description: "Progress or close a corrective action. Closing needs an effectiveness result checked by someone other than the owner.",
    shape: { action_id: id("CAR"), status: z.enum(["open", "implemented", "closed"]).optional(), due_date: date.optional(), owner: person.optional(), effectiveness_result: text().optional(), verified_by: person.optional() },
    run: ({ action_id, ...a }, { db }) => {
      const before = must(db, "corrective_actions", action_id);
      rule(before.status !== "closed", `${action_id} is closed. Record a new finding if the problem came back.`);
      if (a.status === "closed") {
        rule(before.status === "implemented", "Mark the action implemented before closing it.");
        rule(a.effectiveness_result && a.verified_by, "Closing needs effectiveness_result and verified_by.");
        rule(!samePerson(a.verified_by, a.owner ?? before.owner), "Effectiveness must be verified by someone other than the owner.");
      }
      return patch(db, "corrective_actions", before, { ...a, ...(a.status === "closed" && { closed_on: today() }) });
    },
  }),
  tool({
    name: "list_findings", role: "viewer", kind: "read", description: "List findings from all sources with their corrective actions.",
    shape: { open_only: z.boolean().default(false).describe("Only findings without a closed action"), type: z.enum(["major_nonconformity", "minor_nonconformity", "observation", "improvement_opportunity"]).optional() },
    run: ({ open_only, type }, { db }) => list(all(db, "SELECT * FROM findings WHERE (?1 IS NULL OR type=?1) ORDER BY id", type ?? null).map((f): Row => withActions(db, f))
      .filter((f) => !open_only || !f.corrective_actions.length || f.corrective_actions.some((c: Row) => c.status !== "closed"))),
  }),

  // ── Management review ──
  tool({
    name: "get_review_pack", role: "viewer", kind: "read",
    description: "Compile current AIMS data for the seven management review inputs (9.3.2). Facts only; the discussion and decisions belong to top management.",
    shape: {},
    run: (_a, { db }) => {
      const risks = all(db, "SELECT * FROM risks").map((r) => scoreRisk(db, r));
      const cas = all(db, "SELECT * FROM corrective_actions"), systems = all(db, "SELECT * FROM ai_systems");
      const last = all(db, "SELECT * FROM reviews WHERE status='completed' ORDER BY review_date DESC LIMIT 1")[0];
      const gap = all(db, "SELECT id FROM gap_assessments ORDER BY id DESC LIMIT 1")[0];
      return {
        previous_actions: last ? all(db, "SELECT * FROM review_items WHERE review_id=? AND action_owner IS NOT NULL", last.id) : "No earlier completed review.",
        context_changes: { ai_systems_by_stage: count(systems, "lifecycle_stage"), significant_changes: systems.filter((s) => s.significant_change_at).map((s) => ({ system: s.id, note: s.significant_change_note, at: s.significant_change_at })), ask_user: "Any changes in law, market, technology or organization?" },
        interested_party_changes: { external_reports: all(db, "SELECT id,title,severity,status FROM incidents WHERE kind='external_report'"), ask_user: "Any new customer, regulator or community expectations?" },
        nonconformities: { findings: count(all(db, "SELECT type FROM findings"), "type"), corrective_actions: count(cas, "status"), overdue: cas.filter((c) => c.status === "open" && c.due_date < today()).map((c) => c.id) },
        monitoring_results: { objectives: all(db, "SELECT id,title,target,current_value,status FROM objectives"), incidents: count(all(db, "SELECT severity FROM incidents"), "severity"), risks_by_level: count(risks.filter((r) => r.status !== "closed"), "current_level"),
          impact_assessments: count(systems.filter((s) => s.lifecycle_stage !== "retired").map((s) => impactAssessmentState(db, s)), "state"), gap: gap ? gapSummary(db, gap.id) : null },
        audit_results: all(db, "SELECT id,title,status,conclusion FROM audits ORDER BY planned_date DESC LIMIT 5"),
        improvement_opportunities: all(db, "SELECT id,description FROM findings WHERE type IN ('improvement_opportunity','observation')"),
      };
    },
  }),
  tool({
    name: "create_management_review", role: "admin", kind: "write", description: "Schedule a management review (9.3).",
    shape: { title: text(200), review_date: date, chair: person.describe("Must be top management"), attendees: z.array(person).min(1).max(50) },
    run: (a, { db }) => { const t = nowIso(); return { record: insert(db, "reviews", { id: nextId(db, "MR"), ...a, status: "planned", created_at: t, updated_at: t }), required_inputs: REVIEW_INPUTS, required_outputs: REVIEW_OUTPUTS }; },
  }),
  tool({
    name: "record_review_items", role: "admin", kind: "write",
    description: "Record inputs discussed and decisions made. Decisions must come from the user, never from the assistant.",
    shape: { review_id: id("MR"), items: z.array(z.strictObject({ category: z.enum([...Object.keys(REVIEW_INPUTS), ...Object.keys(REVIEW_OUTPUTS)] as [string, ...string[]]), content: text(4000), action_owner: person.optional(), action_due: date.optional() })).min(1).max(40) },
    run: ({ review_id, items }, { db }) => {
      rule(must(db, "reviews", review_id).status === "planned", `${review_id} is completed.`);
      return list(items.map((i) => insert(db, "review_items", { id: nextId(db, "MRI"), review_id, ...i, created_at: nowIso() })));
    },
  }),
  tool({
    name: "complete_management_review", role: "admin", kind: "write", gated: true,
    description: "Complete and lock a management review. Requires all seven inputs and both decision categories.",
    shape: { review_id: id("MR"), completed_on: date },
    run: ({ review_id, completed_on }, { db }) => {
      const before = must(db, "reviews", review_id);
      rule(before.status === "planned", `${review_id} is already completed.`);
      rule(completed_on <= today(), "completed_on cannot be in the future.");
      const items = all(db, "SELECT * FROM review_items WHERE review_id=? ORDER BY id", review_id);
      const missing = [...Object.keys(REVIEW_INPUTS), ...Object.keys(REVIEW_OUTPUTS)].filter((k) => !items.some((i) => i.category === k));
      rule(!missing.length, `Missing: ${missing.join(", ")}. If there was nothing to report, record that.`);
      return { ...patch(db, "reviews", before, { status: "completed", completed_on }), items };
    },
  }),
  tool({
    name: "list_management_reviews", role: "viewer", kind: "read", description: "List management reviews. Pass review_id for one with its minutes.",
    shape: { review_id: id("MR").optional() },
    run: ({ review_id }, { db }) => review_id ? { review: must(db, "reviews", review_id), items: all(db, "SELECT * FROM review_items WHERE review_id=? ORDER BY id", review_id) } : list(all(db, "SELECT * FROM reviews ORDER BY review_date DESC")),
  }),

  // ── Audit log ──
  tool({
    name: "query_audit_log", role: "admin", kind: "read", description: "Search the server's own log of tool calls: who, what, outcome and how it was approved.",
    shape: { tool: text(60).optional(), outcome: z.enum(["success", "error", "denied", "proposed", "declined"]).optional(), since: date.optional(), limit: z.number().int().min(1).max(200).default(50) },
    run: (a, { db }) => list(all(db, "SELECT seq,at,label,role,tool,outcome,approval,params,detail FROM audit_log WHERE (?1 IS NULL OR tool=?1) AND (?2 IS NULL OR outcome=?2) AND (?3 IS NULL OR at>=?3) ORDER BY seq DESC LIMIT ?4", a.tool ?? null, a.outcome ?? null, a.since ?? null, a.limit)),
  }),
  tool({
    name: "verify_audit_log", role: "admin", kind: "read", description: "Check the audit log's hash chain for edited, inserted or missing entries.", shape: {},
    run: (_a, ctx) => verifyAudit(ctx.db, ctx.auditSecret),
  }),
];
