import { z } from "zod";
import { type DB, type Row, all, find, getMeta, insert, nowIso, patch, today } from "../db.js";
import { rule, tool } from "../engine.js";
import { CHECKED_ON, FRAMEWORKS, FRAMEWORK_BY_ID, type Framework, NOT_MAPPED, force, itemState, regionMatches } from "../frameworks.js";
import { date, id, list, must, person, text } from "./common.js";

const DECISIONS = ["in_scope", "watching", "out_of_scope"] as const;
const frameworkId = z.enum(FRAMEWORKS.map((f) => f.id) as [string, ...string[]]);
const NOTE = `Mapping to ISO/IEC 42001 is this project's own judgement, not an official crosswalk or legal advice. Statuses were checked on ${CHECKED_ON}; confirm them at the source.`;
const MEANING = "iso_part_done means the linked ISO 42001 requirements are implemented. It does not mean the framework is met: also do the extra_work, and get legal advice for laws.";

/** What to look at next. Public-sector and financial-sector items are listed apart, so others can skip them. */
const undecided = (rows: Row[]) => {
  const open = rows.filter((f) => f.region_matches_profile && !f.decision), ids = (s?: string) => open.filter((f) => f.sector === s).map((f) => f.id);
  return { undecided_in_your_regions: ids(), undecided_public_sector_only: ids("public"), undecided_financial_sector_only: ids("finance") };
};

export function coverage(db: DB, f: Framework, assessmentId?: string): Row {
  const gap = assessmentId ? must(db, "gap_assessments", assessmentId) : all(db, "SELECT id FROM gap_assessments ORDER BY id DESC LIMIT 1")[0];
  const st = new Map(gap ? all(db, "SELECT requirement_id,status FROM requirement_statuses WHERE assessment_id=?", gap.id).map((r) => [r.requirement_id as string, r.status as string]) : []);
  const items = f.items.map((x) => ({ item: x.id, title: x.title, state: itemState(x.refs, (r) => st.get(r)), iso42001: x.refs, still_open: x.refs.filter((r) => !["implemented", "not_applicable"].includes(st.get(r) ?? "")), extra_work: x.extra ?? null }));
  const n = (s: string) => items.filter((x) => x.state === s).length;
  return { framework_id: f.id, name: f.name, gap_assessment: gap?.id ?? null, summary: { items: items.length, iso_part_done: n("iso_part_done"), partly_done: n("partly_done"), not_started: n("not_started"), not_assessed: n("not_assessed"), not_applicable: n("not_applicable"), outside_iso42001: n("outside_iso42001"), with_extra_work: items.filter((x) => x.extra_work).length }, items };
}

export const frameworkTools = [
  tool({
    name: "list_frameworks", role: "viewer", kind: "read",
    description: `Other AI laws, standards and frameworks related to ISO 42001 (${FRAMEWORKS.length}, e.g. EU AI Act, Canadian federal and provincial rules, NIST AI RMF, OECD, OWASP LLM), with status and the organization's decision on each. Pass framework_id for its requirements mapped to ISO 42001 and what ISO 42001 leaves out.`,
    shape: { framework_id: frameworkId.optional(), region: z.enum(["Global", "EU", "UK", "US", "Singapore", "Australia", "Japan", "Canada"]).optional(), binding_only: z.boolean().default(false).describe("Only what imposes duties today") },
    run: ({ framework_id, region, binding_only }, { db }) => {
      const places = getMeta<Row>(db, "org")?.jurisdictions ?? [];
      const row = (f: Framework): Row => ({ ...f, force: force(f), decision: find(db, "framework_decisions", f.id) ?? null, region_matches_profile: regionMatches(f, places) });
      if (framework_id) return { ...row(FRAMEWORK_BY_ID.get(framework_id)!), note: NOTE };
      const rows = FRAMEWORKS.filter((f) => (!region || f.region === region) && (!binding_only || f.binding)).map(row);
      return { ...list(rows.map(({ items, publisher: _p, source: _s, decision, ...f }) => ({ ...f, items: items.length, decision: decision?.decision ?? "undecided" }))),
        ...undecided(rows), not_mapped: binding_only ? undefined : NOT_MAPPED.filter((x) => !region || x.region === region), note: NOTE };
    },
  }),
  tool({
    name: "set_framework_decision", role: "admin", kind: "write", gated: true,
    description: "Record whether a law or framework is in scope, being watched or out of scope, and why (4.1, 4.2). The decision must come from the user; for laws, suggest legal advice.",
    shape: { framework_id: frameworkId, decision: z.enum(DECISIONS), reason: text(), decided_by: person, review_date: date.optional().describe("When to look at it again") },
    run: ({ framework_id, review_date, ...a }, { db }) => {
      rule(!review_date || review_date > today(), "review_date must be in the future.");
      const before = find(db, "framework_decisions", framework_id), t = nowIso(), v = { ...a, review_date: review_date ?? null, decided_at: t };
      if (before) return patch(db, "framework_decisions", before, v);
      return { record: insert(db, "framework_decisions", { id: framework_id, ...v, updated_at: t }) };
    },
  }),
  tool({
    name: "get_framework_coverage", role: "viewer", kind: "read",
    description: "Show how far the ISO 42001 gap assessment already covers another framework, what is still open, and the extra work ISO 42001 does not include. Without framework_id: a summary for every framework in scope.",
    shape: { framework_id: frameworkId.optional(), assessment_id: id("GAP").optional().describe("Default: latest") },
    run: ({ framework_id, assessment_id }, { db }) => {
      if (framework_id) return { ...coverage(db, FRAMEWORK_BY_ID.get(framework_id)!, assessment_id), meaning: MEANING, note: NOTE };
      const scoped = all(db, "SELECT * FROM framework_decisions WHERE decision='in_scope' ORDER BY id");
      return { ...list(scoped.map((d) => { const { items: _i, ...c } = coverage(db, FRAMEWORK_BY_ID.get(d.id)!, assessment_id); return c; })), ...(!scoped.length && { next_step: "No framework is in scope yet. Use list_frameworks, then set_framework_decision." }), meaning: MEANING, note: NOTE };
    },
  }),
];
