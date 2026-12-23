import { z } from "zod";
import { parseCsv } from "../csv.js";
import { type DB, type Row, all, getMeta, today } from "../db.js";
import { type Ctx, RuleError, rule, tool } from "../engine.js";
import { id, impactAssessmentState, scoreRisk, text } from "./common.js";
import { conformityTools, gapSummary, soaRows } from "./conformity.js";
import { riskTools } from "./risks.js";
import { systemTools } from "./systems.js";

interface Check { clause: string; check: string; ok: boolean; detail: string }

export function readiness(db: DB): Row {
  const checks: Check[] = [];
  const add = (clause: string, check: string, ok: unknown, detail: string) => checks.push({ clause, check, ok: Boolean(ok), detail });
  const problem = (ids: string[], none: string) => (ids.length ? ids.join(", ") : none);
  const org = getMeta<Row>(db, "org"), crit = getMeta<Row>(db, "risk_criteria");
  const systems = all(db, "SELECT * FROM ai_systems WHERE lifecycle_stage<>'retired' ORDER BY id"), risks = all(db, "SELECT * FROM risks ORDER BY id").map((r) => scoreRisk(db, r));
  const live = risks.filter((r) => r.status !== "closed");

  add("4.1", "Context, issues and AI roles recorded", org?.context_issues.length, org ? `${org.context_issues.length} issues` : "Profile not set");
  add("4.2", "Interested parties recorded", org?.interested_parties.length, org ? `${org.interested_parties.length} parties` : "Profile not set");
  add("4.3", "AIMS scope documented", org, org ? "Set" : "Profile not set");
  const policy = all(db, "SELECT * FROM documents WHERE template='ai_policy' AND status='approved'");
  add("5.2", "AI policy approved and in date", policy.some((p) => p.next_review_date >= today()), policy.length ? problem(policy.filter((p) => p.next_review_date < today()).map((p) => `${p.id} overdue for review`), policy[0].id) : "No approved AI policy");
  add("6.1.1", "Risk criteria approved", crit, crit ? `Approved by ${crit.approved_by}` : "Still using defaults");
  add("A.4.2", "AI systems inventoried", systems.length, `${systems.length} active systems`);
  const noRes = systems.filter((s) => !db.prepare("SELECT 1 FROM ai_resources WHERE system_id=?").get(s.id)).map((s) => s.id);
  add("A.4.2", "Resources documented for each system", systems.length && !noRes.length, problem(noRes, systems.length ? "All systems" : "No systems"));

  const ia = systems.map((s) => ({ s, st: impactAssessmentState(db, s) })), badIa = ia.filter((x) => x.st.state !== "current");
  add("6.1.4 / 8.4", "Current impact assessment for each system", systems.length && !badIa.length, problem(badIa.map((x) => `${x.s.id} ${x.st.state.replace(/_/g, " ")}`), systems.length ? "All systems" : "No systems"));
  const noRisk = systems.filter((s) => !risks.some((r) => r.system_id === s.id)).map((s) => s.id);
  add("6.1.2", "Risk assessment for each system", systems.length && !noRisk.length, problem(noRisk, systems.length ? "All systems" : "No systems"));
  const stale = live.filter((r) => { const s = systems.find((x) => x.id === r.system_id); return s?.significant_change_at && r.assessed_at < s.significant_change_at; }).map((r) => r.id);
  add("8.2", "Risks reassessed after significant change", !stale.length, problem(stale, "None outstanding"));
  const untreated = live.filter((r) => !r.within_appetite && r.status !== "accepted" && !db.prepare("SELECT 1 FROM treatments WHERE risk_id=? AND status<>'cancelled'").get(r.id)).map((r) => r.id);
  add("6.1.3", "Every risk above threshold has a treatment", risks.length && !untreated.length, problem(untreated, risks.length ? "None untreated" : "No risks recorded"));
  const unaccepted = live.filter((r) => r.status !== "accepted").map((r) => r.id);
  add("6.1.3", "Residual risks accepted by management", risks.length && !unaccepted.length, problem(unaccepted, risks.length ? "All accepted or closed" : "No risks recorded"));
  const late = all(db, "SELECT id FROM treatments WHERE status IN ('planned','in_progress') AND due_date<? ORDER BY id", today()).map((t) => t.id);
  add("8.3", "No overdue treatments", !late.length, problem(late, "None overdue"));
  const soa = all(db, "SELECT * FROM soas WHERE status='approved'")[0];
  add("6.1.3", "Statement of Applicability approved", soa, soa ? soa.id : "No approved SoA");
  if (soa) {
    const inc = new Set(soaRows(db, soa.id).filter((e) => e.applicable).map((e) => e.control_id));
    const miss = [...new Set(all(db, "SELECT t.controls_json FROM treatments t JOIN risks r ON r.id=t.risk_id WHERE t.status<>'cancelled' AND r.status<>'closed'").flatMap((t) => t.controls as string[]))].filter((c) => !inc.has(c));
    add("6.1.3", "SoA includes every control used by a treatment", !miss.length, problem(miss, "Consistent"));
  }
  const obj = all(db, "SELECT * FROM objectives WHERE status='active' OR status='achieved'"), lateObj = obj.filter((o) => o.status === "active" && o.due_date < today()).map((o) => o.id);
  add("6.2", "AI objectives set and none overdue", obj.length && !lateObj.length, obj.length ? problem(lateObj, `${obj.length} objectives`) : "No objectives");
  const trained = all(db, "SELECT * FROM evidence WHERE verification='accepted' AND (valid_until IS NULL OR valid_until>=?)", today()).some((e) => e.requirement_ids.includes("7.2"));
  add("7.2", "Competence evidence verified", trained, trained ? "Present" : "No accepted, current evidence for 7.2");
  const audit = all(db, "SELECT * FROM audits WHERE status='completed' ORDER BY completed_on DESC LIMIT 1")[0], cutoff = `${Number(today().slice(0, 4)) - 1}${today().slice(4)}`;
  add("9.2", "Internal audit completed in the last 12 months", audit && audit.completed_on >= cutoff, audit ? `${audit.id}, ${audit.completed_on}` : "None completed");
  const mr = all(db, "SELECT * FROM reviews WHERE status='completed' ORDER BY completed_on DESC LIMIT 1")[0];
  add("9.3", "Management review completed in the last 12 months", mr && mr.completed_on >= cutoff, mr ? `${mr.id}, ${mr.completed_on}` : "None completed");
  const nc = all(db, "SELECT id FROM findings WHERE type LIKE '%nonconformity' ORDER BY id").map((f) => ({ id: f.id, a: all(db, "SELECT status,due_date FROM corrective_actions WHERE finding_id=?", f.id) }));
  const badNc = nc.filter((f) => !f.a.length || f.a.some((c) => c.status === "open" && c.due_date < today())).map((f) => f.id);
  add("10.2", "Each nonconformity has an action that is not overdue", !badNc.length, problem(badNc, `${nc.length} nonconformities, all covered`));
  const major = all(db, "SELECT id FROM findings WHERE type='major_nonconformity' ORDER BY id").map((f) => f.id as string).filter((f) => !db.prepare("SELECT 1 FROM corrective_actions WHERE finding_id=? AND status='closed'").get(f));
  add("10.2", "No open major nonconformities", !major.length, problem(major, "None"));

  const gap = all(db, "SELECT id FROM gap_assessments ORDER BY id DESC LIMIT 1")[0];
  return {
    passed: checks.filter((c) => c.ok).length, total: checks.length, not_met: checks.filter((c) => !c.ok), met: checks.filter((c) => c.ok), latest_gap_assessment: gap ? { id: gap.id, ...gapSummary(db, gap.id) } : null,
    meaning: "These checks show whether expected records exist and agree with each other. They do not judge quality and do not predict a certification result. Only an accredited certification body can certify.",
  };
}

const IMPORTS: Record<string, { tool: any; numbers: string[]; arrays: string[]; booleans: string[] }> = {
  ai_systems: { tool: systemTools.find((t) => t.name === "register_ai_system")!, numbers: [], arrays: ["org_roles", "jurisdictions"], booleans: ["uses_personal_data"] },
  risks: { tool: riskTools.find((t) => t.name === "create_risk")!, numbers: ["likelihood", "severity_organization", "severity_individuals", "severity_society"], arrays: ["affected_objectives"], booleans: [] },
  gap_statuses: { tool: conformityTools.find((t) => t.name === "update_gap_assessment")!, numbers: [], arrays: [], booleans: [] },
};

export const readinessTools = [
  tool({
    name: "check_readiness", role: "viewer", kind: "read",
    description: "Check whether the records a certification audit would expect exist and are consistent, and list what is missing. Good starting point for 'what should we do next?'.",
    shape: {}, run: (_a, { db }) => readiness(db),
  }),
  tool({
    name: "import_csv", role: "analyst", kind: "write", gated: true,
    description: "Bulk-import AI systems, risks or gap assessment statuses from CSV text, all or nothing. Headers match the fields of register_ai_system or create_risk; gap_statuses needs assessment_id and the headers requirement_id, status, notes. Separate list values with ';'. The preview shows every parsed record.",
    shape: { kind: z.enum(["ai_systems", "risks", "gap_statuses"]), csv: text(300_000), assessment_id: id("GAP").optional().describe("Only for gap_statuses") },
    run: ({ kind, csv, assessment_id }, ctx: Ctx) => {
      const spec = IMPORTS[kind], gap = kind === "gap_statuses", seen = new Set<string>();
      rule(gap === Boolean(assessment_id), gap ? "gap_statuses needs assessment_id." : "assessment_id is only for gap_statuses.");
      let rows: Record<string, string>[];
      try { rows = parseCsv(csv); } catch (e) { throw new RuleError((e as Error).message); }
      rule(rows.length > 0 && rows.length <= 500, "The CSV needs a header and between 1 and 500 rows.");
      const errors: string[] = [], records: Row[] = [];
      rows.forEach((r, n) => {
        const o: Row = {};
        for (const [k, v] of Object.entries(r)) {
          if (v === "") continue;
          o[k] = spec.numbers.includes(k) ? Number(v) : spec.arrays.includes(k) ? v.split(";").map((s) => s.trim()).filter(Boolean)
            : spec.booleans.includes(k) ? (/^(yes|true|1)$/i.test(v) ? true : /^(no|false|0)$/i.test(v) ? false : v) : v;
        }
        if (gap && seen.has(o.requirement_id)) { errors.push(`Row ${n + 2}: ${o.requirement_id} appears twice`); return; }
        seen.add(o.requirement_id);
        const p = spec.tool.schema.safeParse(gap ? { assessment_id, items: [o] } : o);
        if (!p.success) { errors.push(`Row ${n + 2}: ${p.error.issues.map((i: any) => `${i.path.join(".") || "columns"}: ${i.message}`).join("; ")}`); return; }
        try { const r = spec.tool.run(p.data, ctx); records.push(gap ? r.changed[0] : r.record); }
        catch (e) { errors.push(`Row ${n + 2}: ${/UNIQUE/.test((e as Error).message) ? `"${o.name}" already exists` : (e as Error).message}`); }
      });
      rule(!errors.length, `Nothing imported. ${errors.length} row(s) have errors. ${errors.slice(0, 20).join(" | ")}`);
      return { imported: records.length, records };
    },
  }),
];
