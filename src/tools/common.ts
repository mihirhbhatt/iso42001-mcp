import { z } from "zod";
import { CONTROL_BY_ID, OBJECTIVES, RISK_SOURCES, clauseOrControl } from "../catalog.js";
import { type DB, type Row, find, getMeta, today } from "../db.js";
import { rule } from "../engine.js";

export const text = (max = 2000) => z.string().trim().min(1).max(max);
export const person = z.string().trim().min(2).max(120).describe("Person's name, optionally with job title");
export const date = z.iso.date();
export const score = z.number().int().min(1).max(5);
export const id = (prefix: string) => z.string().regex(new RegExp(`^${prefix}-\\d{3,}$`), `expected an ID like ${prefix}-001`);
export const oneOf = <T extends Record<string, unknown>>(o: T) => z.enum(Object.keys(o) as [string, ...string[]]);
export const objectiveRef = oneOf(OBJECTIVES);
export const riskSource = oneOf(RISK_SOURCES);

export function must(db: DB, table: string, recordId: string): Row {
  const r = find(db, table, recordId);
  rule(r, `${recordId} does not exist.`);
  return r;
}
export function checkRequirement(db: DB, ids: string[]): void {
  for (const x of ids) {
    rule(clauseOrControl(x) || find(db, "custom_controls", x), `"${x}" is not a known clause, Annex A control or custom control. Use list_controls or list_clauses.`);
  }
}
export function checkControls(db: DB, ids: string[]): void {
  for (const x of ids) rule(CONTROL_BY_ID.has(x) || find(db, "custom_controls", x), `"${x}" is not an Annex A control (e.g. A.6.2.4) or custom control.`);
}
/** Name comparison that casing, spacing or an appended job title cannot defeat. */
export const samePerson = (a: string, b: string) => {
  const n = (s: string) => s.split(/[,(]/)[0].normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
  return n(a) === n(b);
};

export interface Criteria {
  low_max: number; medium_max: number; high_max: number; acceptance_threshold: number;
  likelihood_scale: string[]; severity_scale: string[]; approved_by: string | null;
}
export const DEFAULT_CRITERIA: Criteria = {
  low_max: 4, medium_max: 9, high_max: 16, acceptance_threshold: 6, approved_by: null,
  likelihood_scale: ["Rare", "Unlikely", "Possible", "Likely", "Almost certain"],
  severity_scale: ["Negligible", "Minor", "Moderate", "Major", "Severe or irreversible"],
};
export const criteria = (db: DB): Criteria => getMeta<Criteria>(db, "risk_criteria") ?? DEFAULT_CRITERIA;
export const level = (n: number, c: Criteria) => (n <= c.low_max ? "low" : n <= c.medium_max ? "medium" : n <= c.high_max ? "high" : "critical");

export function scoreRisk(db: DB, r: Row): Row {
  const c = criteria(db);
  const severity = Math.max(r.severity_organization, r.severity_individuals, r.severity_society);
  const inherent = r.likelihood * severity;
  const residual = r.residual_likelihood ? r.residual_likelihood * r.residual_severity : null;
  const current = residual ?? inherent;
  return {
    ...r, inherent_score: inherent, inherent_level: level(inherent, c), residual_score: residual,
    residual_level: residual === null ? null : level(residual, c), current_score: current, current_level: level(current, c),
    within_appetite: current <= c.acceptance_threshold,
  };
}

/** Is there an approved impact assessment that is in date and newer than the last significant change? */
export function impactAssessmentState(db: DB, system: Row): { state: "current" | "missing" | "overdue" | "outdated_by_change"; id?: string } {
  const a = db.prepare("SELECT * FROM impact_assessments WHERE system_id=? AND status='approved' ORDER BY approved_at DESC LIMIT 1").get(system.id) as Row | undefined;
  if (!a) return { state: "missing" };
  // The assessment must have been started after the change; approving an older draft does not count.
  if (system.significant_change_at && a.created_at < system.significant_change_at) return { state: "outdated_by_change", id: a.id };
  if (a.next_review_date < today()) return { state: "overdue", id: a.id };
  return { state: "current", id: a.id };
}

export const list = (rows: Row[]) => ({ count: rows.length, items: rows });
