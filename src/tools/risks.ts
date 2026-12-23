import { z } from "zod";
import { type DB, all, insert, nextId, nowIso, patch, setMeta, today } from "../db.js";
import { rule, tool } from "../engine.js";
import { checkControls, criteria, date, id, level, list, must, objectiveRef, person, riskSource, score, scoreRisk, text } from "./common.js";

/** Closes the running acceptance but keeps it in the history. */
function endAcceptance(db: DB, riskId: string, reason: string): void {
  for (const a of all(db, "SELECT * FROM risk_acceptances WHERE risk_id=? AND ended_at IS NULL", riskId)) patch(db, "risk_acceptances", a, { ended_at: nowIso(), end_reason: reason });
}

export const riskTools = [
  tool({
    name: "set_risk_criteria", role: "admin", kind: "write", gated: true,
    description: "Set the AI risk criteria (6.1.1): score bands, acceptance threshold and scale wording. Score is likelihood × the highest severity for organization, individuals or society (1 to 25).",
    shape: {
      low_max: z.number().int().min(1).max(24).default(4), medium_max: z.number().int().min(1).max(24).default(9), high_max: z.number().int().min(1).max(24).default(16),
      acceptance_threshold: z.number().int().min(1).max(25).describe("Highest score that can be accepted without an exception"),
      likelihood_scale: z.array(text(300)).length(5).default(["Rare", "Unlikely", "Possible", "Likely", "Almost certain"]),
      severity_scale: z.array(text(300)).length(5).default(["Negligible", "Minor", "Moderate", "Major", "Severe or irreversible"]),
      approved_by: person,
    },
    run: (a, { db }) => {
      rule(a.low_max < a.medium_max && a.medium_max < a.high_max, "Bands must increase: low_max < medium_max < high_max.");
      const before = criteria(db);
      setMeta(db, "risk_criteria", a);
      return { criteria: a, replaced: before, effect: "Levels of all existing risks are recalculated with these bands." };
    },
  }),
  tool({
    name: "create_risk", role: "analyst", kind: "write",
    description: "Add an AI risk (6.1.2, 8.2). Rate severity separately for the organization, individuals and society. Link the impact entry it came from where possible.",
    shape: {
      title: text(200), description: text(), system_id: id("SYS").optional().describe("Omit only for organization-wide risks"), impact_id: id("IMP").optional(),
      risk_source: riskSource.describe("Annex C.3 risk source"), affected_objectives: z.array(objectiveRef).min(1).describe("Annex C.2 objectives, e.g. C.2.5 fairness"),
      likelihood: score, severity_organization: score, severity_individuals: score, severity_society: score, owner: person,
    },
    run: (a, { db }) => {
      if (a.system_id) must(db, "ai_systems", a.system_id);
      if (a.impact_id) {
        const ia = must(db, "impact_assessments", must(db, "impacts", a.impact_id).assessment_id);
        rule(a.system_id === ia.system_id, `${a.impact_id} belongs to ${ia.system_id}; the risk must reference the same system.`);
      }
      const t = nowIso();
      const r = scoreRisk(db, insert(db, "risks", { id: nextId(db, "RISK"), ...a, status: "open", assessed_at: t, created_at: t, updated_at: t }));
      return { record: r, next_step: r.within_appetite ? "Within the acceptance threshold: accept_risk or treat it." : "Above the acceptance threshold: add_risk_treatment." };
    },
  }),
  tool({
    name: "update_risk", role: "analyst", kind: "write", gated: true,
    description: "Reassess, set residual scores, close or reopen a risk. Changed scores cancel any earlier acceptance. Residual scores need an implemented treatment verified as effective.",
    shape: {
      risk_id: id("RISK"), title: text(200).optional(), description: text().optional(), owner: person.optional(),
      likelihood: score.optional(), severity_organization: score.optional(), severity_individuals: score.optional(), severity_society: score.optional(),
      residual_likelihood: score.optional(), residual_severity: score.optional(), reassessed: z.boolean().default(false).describe("True if the risk was reviewed, even when scores stay the same"),
      status: z.enum(["open", "closed"]).optional(), closure_reason: text().optional(),
    },
    run: ({ risk_id, reassessed, ...a }, { db }) => {
      const before = must(db, "risks", risk_id);
      const inherent = (["likelihood", "severity_organization", "severity_individuals", "severity_society"] as const).some((k) => a[k] !== undefined && a[k] !== before[k]);
      const residual = a.residual_likelihood !== undefined || a.residual_severity !== undefined;
      const v: Record<string, unknown> = { ...a };
      if (inherent && !residual && before.residual_likelihood) Object.assign(v, { residual_likelihood: null, residual_severity: null });
      if (residual) {
        const l = a.residual_likelihood ?? before.residual_likelihood, s = a.residual_severity ?? before.residual_severity;
        rule(l && s, "Give both residual_likelihood and residual_severity.");
        rule(db.prepare("SELECT 1 FROM treatments WHERE risk_id=? AND status='implemented' AND effectiveness='effective'").get(risk_id),
          "Residual scores need at least one treatment that is implemented and verified as effective (8.3). Use update_risk_treatment first.");
      }
      if (inherent || residual || reassessed) v.assessed_at = nowIso();
      if (a.status === "closed") rule(a.closure_reason, "Give a closure_reason.");
      const after = scoreRisk(db, { ...before, ...Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined)) });
      if (before.accepted_at && (after.current_score !== before.accepted_score || a.status === "open")) {
        Object.assign(v, { accepted_by: null, accepted_at: null, accepted_score: null, acceptance_rationale: null, status: a.status ?? "open" });
        endAcceptance(db, risk_id, after.current_score !== before.accepted_score ? `Score changed from ${before.accepted_score} to ${after.current_score}` : "Risk reopened");
      }
      const r = patch(db, "risks", before, v);
      rule(Object.keys(r.changes).length, "Nothing would change.");
      return { record: scoreRisk(db, r.record), changes: r.changes };
    },
  }),
  tool({
    name: "list_risks", role: "viewer", kind: "read",
    description: "List the AI risk register, highest current score first. Pass risk_id for one risk with its treatments.",
    shape: { risk_id: id("RISK").optional(), system_id: id("SYS").optional(), status: z.enum(["open", "accepted", "closed"]).optional(), above_threshold_only: z.boolean().default(false) },
    run: ({ risk_id, system_id, status, above_threshold_only }, { db }) => {
      if (risk_id) return { risk: scoreRisk(db, must(db, "risks", risk_id)), treatments: all(db, "SELECT * FROM treatments WHERE risk_id=? ORDER BY id", risk_id), criteria: criteria(db) };
      const rows = all(db, "SELECT * FROM risks WHERE (?1 IS NULL OR system_id=?1) AND (?2 IS NULL OR status=?2)", system_id ?? null, status ?? null)
        .map((r) => scoreRisk(db, r)).filter((r) => !above_threshold_only || !r.within_appetite).sort((a, b) => b.current_score - a.current_score || a.id.localeCompare(b.id));
      return { ...list(rows), acceptance_threshold: criteria(db).acceptance_threshold };
    },
  }),
  tool({
    name: "add_risk_treatment", role: "analyst", kind: "write",
    description: "Plan a treatment for a risk (6.1.3). 'mitigate' must name the Annex A or custom controls it relies on; those links justify the Statement of Applicability.",
    shape: { risk_id: id("RISK"), option: z.enum(["mitigate", "avoid", "share", "retain"]), description: text(), controls: z.array(z.string().max(20)).max(40).default([]), owner: person, due_date: date },
    run: (a, { db }) => {
      rule(must(db, "risks", a.risk_id).status !== "closed", "This risk is closed. Reopen it first.");
      rule(a.option !== "mitigate" || a.controls.length, "Mitigation needs at least one control.");
      checkControls(db, a.controls);
      const t = nowIso();
      return { record: insert(db, "treatments", { id: nextId(db, "TRT"), ...a, controls: [...new Set(a.controls)], status: "planned", created_at: t, updated_at: t }) };
    },
  }),
  tool({
    name: "update_risk_treatment", role: "analyst", kind: "write", gated: true,
    description: "Update treatment progress and record whether it proved effective (8.3).",
    shape: {
      treatment_id: id("TRT"), status: z.enum(["planned", "in_progress", "implemented", "cancelled"]).optional(), due_date: date.optional(), owner: person.optional(), description: text().optional(),
      effectiveness: z.enum(["effective", "ineffective"]).optional(), effectiveness_notes: text().optional().describe("How effectiveness was checked"),
    },
    run: ({ treatment_id, ...a }, { db }) => {
      const before = must(db, "treatments", treatment_id);
      const status = a.status ?? before.status;
      rule(!a.effectiveness || (status === "implemented" && a.effectiveness_notes), "Effectiveness needs an implemented treatment and effectiveness_notes saying how it was checked.");
      const reset = status !== "implemented" && before.effectiveness ? { effectiveness: null, effectiveness_notes: null } : {};
      const r = patch(db, "treatments", before, { ...a, ...reset });
      rule(Object.keys(r.changes).length, "Nothing would change.");
      // A residual score must not outlive the treatment that justified it.
      const risk = must(db, "risks", before.risk_id);
      let withdrawn = false;
      if (risk.residual_likelihood && !db.prepare("SELECT 1 FROM treatments WHERE risk_id=? AND status='implemented' AND effectiveness='effective'").get(risk.id)) {
        withdrawn = true;
        patch(db, "risks", risk, { residual_likelihood: null, residual_severity: null, accepted_by: null, accepted_at: null, accepted_score: null, acceptance_rationale: null, status: risk.status === "accepted" ? "open" : risk.status });
        endAcceptance(db, risk.id, `${treatment_id} is no longer an effective treatment`);
      }
      return { ...r, ...(withdrawn && { consequence: `${risk.id}: residual scores and any acceptance withdrawn, because no effective treatment remains.` }) };
    },
  }),
  tool({
    name: "accept_risk", role: "admin", kind: "write", gated: true,
    description: "Record designated management's acceptance of a risk at its current score (6.1.3). Above the threshold it needs exception_justification. Never invent the accepting person.",
    shape: { risk_id: id("RISK"), accepted_by: person.describe("Designated manager accepting the risk"), rationale: text(), exception_justification: text().optional() },
    run: (a, { db }) => {
      const before = must(db, "risks", a.risk_id);
      rule(before.status === "open", `Only open risks can be accepted; ${a.risk_id} is ${before.status}.`);
      const r = scoreRisk(db, before), c = criteria(db);
      rule(r.within_appetite || a.exception_justification, `Current score ${r.current_score} (${level(r.current_score, c)}) exceeds the acceptance threshold of ${c.acceptance_threshold}. Treat it further or give an exception_justification.`);
      const res = patch(db, "risks", before, { status: "accepted", accepted_by: a.accepted_by, accepted_at: nowIso(), accepted_score: r.current_score,
        acceptance_rationale: a.rationale + (a.exception_justification && !r.within_appetite ? `\nException: ${a.exception_justification}` : "") });
      const acceptance = insert(db, "risk_acceptances", { id: nextId(db, "ACC"), risk_id: a.risk_id, accepted_by: a.accepted_by, accepted_at: res.record.accepted_at, rationale: a.rationale, exception_justification: r.within_appetite ? null : a.exception_justification,
        inherent_score: r.inherent_score, residual_score: r.residual_score, accepted_score: r.current_score, threshold: c.acceptance_threshold, updated_at: nowIso() });
      return { record: scoreRisk(db, res.record), changes: res.changes, acceptance_id: acceptance.id, accepted_on: today() };
    },
  }),
  tool({
    name: "list_risk_acceptances", role: "viewer", kind: "read",
    description: "History of who accepted which risk, at what score and threshold, including acceptances that later ended and why. Use for audit questions about risk sign-off.",
    shape: { risk_id: id("RISK").optional(), state: z.enum(["all", "active", "ended"]).default("all") },
    run: ({ risk_id, state }, { db }) => list(all(db, "SELECT * FROM risk_acceptances WHERE (?1 IS NULL OR risk_id=?1) ORDER BY id DESC", risk_id ?? null)
      .filter((x) => state === "all" || (state === "ended") === Boolean(x.ended_at)).map((x) => ({ ...x, above_threshold: x.threshold === null ? null : x.accepted_score > x.threshold }))),
  }),
];
