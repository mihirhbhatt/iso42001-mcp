import { z } from "zod";
import { CLAUSES, CLAUSE_BY_ID, CONTROLS, clauseOrControl } from "../catalog.js";
import { type DB, type Row, all, insert, nextId, nowIso, patch, today } from "../db.js";
import { RuleError, rule, tool } from "../engine.js";
import { checkRequirement, date, id, list, must, person, samePerson, scoreRisk, text } from "./common.js";

const STATUS = ["not_assessed", "not_implemented", "partial", "implemented", "not_applicable"] as const;
const title = (db: DB, x: string) => clauseOrControl(x)?.title ?? (db.prepare("SELECT title FROM custom_controls WHERE id=?").get(x) as Row | undefined)?.title ?? "";

/** Requirements backed by evidence that a second person accepted and that has not expired. */
export function verifiedRequirements(db: DB): Set<string> {
  return new Set(all(db, "SELECT requirement_ids_json FROM evidence WHERE verification='accepted' AND (valid_until IS NULL OR valid_until>=?)", today()).flatMap((e) => e.requirement_ids as string[]));
}
export function gapSummary(db: DB, assessmentId: string): Row {
  const rows = all(db, "SELECT requirement_id,status,notes FROM requirement_statuses WHERE assessment_id=?", assessmentId);
  const proven = verifiedRequirements(db);
  const calc = (set: Row[]) => {
    const n = Object.fromEntries(STATUS.map((s) => [s, set.filter((r) => r.status === s).length])) as Record<(typeof STATUS)[number], number>;
    const assessed = n.not_implemented + n.partial + n.implemented;
    return { total: set.length, ...n, implementation_score_pct: assessed ? Math.round((100 * (n.implemented + n.partial / 2)) / assessed) : null };
  };
  return {
    clauses: calc(rows.filter((r) => CLAUSE_BY_ID.has(r.requirement_id))), controls: calc(rows.filter((r) => !CLAUSE_BY_ID.has(r.requirement_id))),
    score_basis: "implemented = 1, partial = 0.5, over requirements assessed so far; not_assessed and not_applicable are left out. Not a certification score.",
    implemented_without_verified_evidence: rows.filter((r) => r.status === "implemented" && !proven.has(r.requirement_id)).map((r) => r.requirement_id),
  };
}
export const requirementOrder = [...CLAUSES, ...CONTROLS].map((x) => x.id);
export function gapRows(db: DB, assessmentId: string): Row[] {
  return all(db, "SELECT * FROM requirement_statuses WHERE assessment_id=?", assessmentId)
    .map((r) => ({ requirement_id: r.requirement_id, title: title(db, r.requirement_id), status: r.status, notes: r.notes }))
    .sort((a, b) => requirementOrder.indexOf(a.requirement_id) - requirementOrder.indexOf(b.requirement_id));
}
export function soaRows(db: DB, soaId: string): Row[] {
  const o = (x: string) => { const i = CONTROLS.findIndex((c) => c.id === x); return i < 0 ? 999 : i; };
  return all(db, "SELECT * FROM soa_entries WHERE soa_id=?", soaId).map(({ soa_id: _s, updated_at: _u, ...e }): Row => ({ ...e, title: title(db, e.control_id) }))
    .sort((a, b) => o(a.control_id) - o(b.control_id) || a.control_id.localeCompare(b.control_id));
}
const undecided = (db: DB, soaId: string) => all(db, "SELECT control_id FROM soa_entries WHERE soa_id=? AND (applicable IS NULL OR justification IS NULL)", soaId).map((r) => r.control_id as string);

const PHASES: { name: string; match: RegExp; share: number }[] = [
  { name: "1. Foundation: scope, policy, roles, criteria", match: /^(4\.|5\.|6\.1\.1|6\.3|7\.|A\.2\.|A\.3\.)/, share: 0.25 },
  { name: "2. Inventory, impact and risk", match: /^(6\.|8\.2|8\.4|A\.4\.|A\.5\.)/, share: 0.25 },
  { name: "3. Operational controls", match: /^(8\.|A\.)/, share: 0.35 },
  { name: "4. Audit, review and improvement", match: /^(9\.|10\.)/, share: 0.15 },
];

export const conformityTools = [
  tool({
    name: "create_gap_assessment", role: "analyst", kind: "write",
    description: "Start a gap assessment covering all 32 sub-clauses and 38 Annex A controls. Everything starts as not_assessed.",
    shape: { name: text(200), assessor: person },
    run: (a, { db }) => {
      const t = nowIso(), r = insert(db, "gap_assessments", { id: nextId(db, "GAP"), ...a, created_at: t, updated_at: t });
      for (const x of requirementOrder) insert(db, "requirement_statuses", { assessment_id: r.id, requirement_id: x, status: "not_assessed", updated_at: t });
      return { record: r, requirements: requirementOrder.length };
    },
  }),
  tool({
    name: "update_gap_assessment", role: "analyst", kind: "write",
    description: "Record status for one or more requirements. Base it on what the user tells you; do not infer 'implemented'. Notes are required for partial and not_applicable. Clauses 4 to 10 cannot be not_applicable.",
    shape: { assessment_id: id("GAP"), items: z.array(z.strictObject({ requirement_id: z.string().max(20), status: z.enum(STATUS), notes: text().optional() })).min(1).max(70) },
    run: ({ assessment_id, items }, { db }) => {
      must(db, "gap_assessments", assessment_id);
      const t = nowIso();
      const changed = items.map((i) => {
        const old = db.prepare("SELECT status,notes FROM requirement_statuses WHERE assessment_id=? AND requirement_id=?").get(assessment_id, i.requirement_id) as Row | undefined;
        rule(old, `"${i.requirement_id}" is not in this assessment.`);
        rule(!(i.status === "not_applicable" && CLAUSE_BY_ID.has(i.requirement_id)), `${i.requirement_id} is a management system requirement and cannot be not_applicable.`);
        rule(!["partial", "not_applicable"].includes(i.status) || i.notes, `${i.requirement_id}: explain the ${i.status} status in notes.`);
        db.prepare("UPDATE requirement_statuses SET status=?, notes=?, updated_at=? WHERE assessment_id=? AND requirement_id=?")
          .run(i.status, i.notes ?? (old.status === i.status ? old.notes : null), t, assessment_id, i.requirement_id);
        return { requirement_id: i.requirement_id, from: old.status, to: i.status };
      });
      db.prepare("UPDATE gap_assessments SET updated_at=? WHERE id=?").run(t, assessment_id);
      return { changed, summary: gapSummary(db, assessment_id) };
    },
  }),
  tool({
    name: "list_gap_assessments", role: "viewer", kind: "read",
    description: "List gap assessments with scores. Pass assessment_id for every requirement's status.",
    shape: { assessment_id: id("GAP").optional() },
    run: ({ assessment_id }, { db }) => assessment_id
      ? { assessment: must(db, "gap_assessments", assessment_id), summary: gapSummary(db, assessment_id), requirements: gapRows(db, assessment_id) }
      : list(all(db, "SELECT * FROM gap_assessments ORDER BY id DESC").map((g) => ({ ...g, summary: gapSummary(db, g.id) }))),
  }),
  tool({
    name: "generate_roadmap", role: "viewer", kind: "read",
    description: "Turn a gap assessment into a phased remediation roadmap. Within each phase, controls linked to the highest open risks come first.",
    shape: { assessment_id: id("GAP"), weeks: z.number().int().min(4).max(104).default(26), start_date: date.optional() },
    run: ({ assessment_id, weeks, start_date }, { db }) => {
      must(db, "gap_assessments", assessment_id);
      const heat = new Map<string, number>();
      for (const t of all(db, "SELECT * FROM treatments WHERE status<>'cancelled'")) {
        const r = scoreRisk(db, must(db, "risks", t.risk_id));
        if (r.status === "open") for (const c of t.controls) heat.set(c, Math.max(heat.get(c) ?? 0, r.current_score));
      }
      const open = gapRows(db, assessment_id).filter((r) => ["not_implemented", "partial"].includes(r.status));
      const start = new Date(`${start_date ?? today()}T00:00:00Z`).getTime();
      const day = (w: number) => new Date(start + w * 7 * 864e5).toISOString().slice(0, 10);
      const used = new Set<string>();
      let at = 0;
      const phases = PHASES.map((p) => {
        const from = Math.round(at * weeks); at += p.share; const to = Math.round(at * weeks);
        const items = open.filter((r) => !used.has(r.requirement_id) && p.match.test(r.requirement_id));
        items.forEach((r) => used.add(r.requirement_id));
        return { phase: p.name, start: day(from), end: day(to), items: items.map((r): Row => ({ ...r, linked_risk_score: heat.get(r.requirement_id) ?? null, evidence_to_produce: clauseOrControl(r.requirement_id)?.evidence }))
          .sort((a, b) => (b.linked_risk_score ?? 0) - (a.linked_risk_score ?? 0) || Number(a.status === "partial") - Number(b.status === "partial")) };
      });
      return { weeks, phases, open_items: open.length, not_assessed: gapRows(db, assessment_id).filter((r) => r.status === "not_assessed").length,
        note: "Phase lengths are a fixed split of the period, not an effort estimate. Adjust with the user. Unassessed requirements are not included." };
    },
  }),

  // ── Statement of Applicability ──
  tool({
    name: "add_custom_control", role: "analyst", kind: "write",
    description: "Add an organization-specific control beyond Annex A (6.1.3 d).",
    shape: { control_id: z.string().regex(/^ORG-[A-Z0-9][A-Z0-9.-]{0,14}$/, "use the form ORG-1 or ORG-SEC.2"), title: text(200), description: text() },
    run: (a, { db }) => ({ record: insert(db, "custom_controls", { id: a.control_id, title: a.title, description: a.description, created_at: nowIso() }), note: "It appears in the next SoA version you generate." }),
  }),
  tool({
    name: "generate_soa", role: "analyst", kind: "write",
    description: "Generate a new Statement of Applicability version for all 38 controls plus custom ones. Pre-fills only what your records support: controls used by risk treatments, or marked not_applicable in the gap assessment. The rest is left undecided for the user.",
    shape: { assessment_id: id("GAP").describe("Gap assessment supplying implementation status") },
    run: ({ assessment_id }, { db }) => {
      must(db, "gap_assessments", assessment_id);
      const prev = all(db, "SELECT * FROM soas ORDER BY version DESC LIMIT 1")[0];
      rule(prev?.status !== "draft", `${prev?.id} is still a draft. Finish it with update_soa_entries and approve_soa before generating a new version.`);
      const t = nowIso();
      const soa = insert(db, "soas", { id: nextId(db, "SOA"), version: (prev?.version ?? 0) + 1, assessment_id, status: "draft", created_at: t, updated_at: t });
      const carried = new Map((prev ? all(db, "SELECT * FROM soa_entries WHERE soa_id=?", prev.id) : []).map((e) => [e.control_id, e]));
      const gap = new Map(gapRows(db, assessment_id).map((r) => [r.requirement_id, r]));
      const uses = new Map<string, Set<string>>();
      for (const x of all(db, "SELECT t.controls_json, t.risk_id FROM treatments t JOIN risks r ON r.id=t.risk_id WHERE t.status<>'cancelled' AND r.status<>'closed'"))
        for (const c of x.controls) uses.set(c, (uses.get(c) ?? new Set()).add(x.risk_id));
      for (const cid of [...CONTROLS.map((c) => c.id), ...all(db, "SELECT id FROM custom_controls ORDER BY id").map((c) => c.id as string)]) {
        const g = gap.get(cid), risks = uses.get(cid), old = carried.get(cid);
        let e: Row = { applicable: null, justification: null, basis: "undecided" };
        if (risks) e = { applicable: true, justification: `Needed to treat ${[...risks].sort().join(", ")}.`, basis: "risk_treatment" };
        else if (old && old.basis === "decision") e = { applicable: old.applicable, justification: old.justification, basis: "decision" };
        else if (g?.status === "not_applicable") e = { applicable: false, justification: g.notes, basis: "gap_assessment" };
        const conflict = risks && (g?.status === "not_applicable" || old?.applicable === false);
        insert(db, "soa_entries", { soa_id: soa.id, control_id: cid, ...e, responsible: old?.responsible ?? null,
          implementation_status: e.applicable === false ? "not_applicable" : g && g.status !== "not_applicable" ? g.status : conflict ? "not_implemented" : "not_assessed", updated_at: t });
      }
      return { record: soa, undecided_controls: undecided(db, soa.id), next_step: "Agree each undecided control with the user, then update_soa_entries." };
    },
  }),
  tool({
    name: "update_soa_entries", role: "analyst", kind: "write", gated: true,
    description: "Decide applicability for one or more controls in a draft SoA. Every inclusion and exclusion needs a justification in the user's own terms.",
    shape: { soa_id: id("SOA"), entries: z.array(z.strictObject({
      control_id: z.string().max(20), applicable: z.boolean(), justification: text(),
      implementation_status: z.enum(["not_assessed", "not_implemented", "partial", "implemented"]).optional(), responsible: person.optional() })).min(1).max(80) },
    run: ({ soa_id, entries }, { db }) => {
      rule(must(db, "soas", soa_id).status === "draft", "Approved SoAs are immutable. Generate a new version.");
      const changes = entries.map((e) => {
        const old = all(db, "SELECT * FROM soa_entries WHERE soa_id=? AND control_id=?", soa_id, e.control_id)[0];
        rule(old, `${e.control_id} is not in ${soa_id}.`);
        if (!e.applicable && old.basis === "risk_treatment") throw new RuleError(`${e.control_id} is used to treat risks (${old.justification}) Change the treatment before excluding it.`);
        const status = e.applicable ? e.implementation_status ?? (old.implementation_status === "not_applicable" ? "not_assessed" : old.implementation_status) : "not_applicable";
        const basis = old.basis === "risk_treatment" ? "risk_treatment" : "decision";
        db.prepare("UPDATE soa_entries SET applicable=?, justification=?, implementation_status=?, responsible=coalesce(?,responsible), basis=?, updated_at=? WHERE soa_id=? AND control_id=?")
          .run(Number(e.applicable), e.justification, status, e.responsible ?? null, basis, nowIso(), soa_id, e.control_id);
        return { control_id: e.control_id, applicable: { from: old.applicable, to: e.applicable }, justification: e.justification, implementation_status: { from: old.implementation_status, to: status } };
      });
      return { changes, still_undecided: undecided(db, soa_id) };
    },
  }),
  tool({
    name: "get_soa", role: "viewer", kind: "read",
    description: "Read a Statement of Applicability (latest by default).",
    shape: { soa_id: id("SOA").optional() },
    run: ({ soa_id }, { db }) => {
      const soa = soa_id ? must(db, "soas", soa_id) : all(db, "SELECT * FROM soas ORDER BY version DESC LIMIT 1")[0];
      rule(soa, "No SoA yet. Use generate_soa.");
      return { soa, undecided_controls: undecided(db, soa.id), entries: soaRows(db, soa.id) };
    },
  }),
  tool({
    name: "approve_soa", role: "admin", kind: "write", gated: true,
    description: "Approve and lock the SoA. Fails while any control is undecided.",
    shape: { soa_id: id("SOA"), approved_by: person },
    run: ({ soa_id, approved_by }, { db }) => {
      const before = must(db, "soas", soa_id), open = undecided(db, soa_id);
      rule(before.status === "draft", `${soa_id} is already ${before.status}.`);
      rule(!open.length, `Undecided controls: ${open.join(", ")}.`);
      db.prepare("UPDATE soas SET status='superseded' WHERE status='approved'").run();
      const e = soaRows(db, soa_id);
      return { ...patch(db, "soas", before, { status: "approved", approved_by, approved_at: nowIso() }), included: e.filter((x) => x.applicable).length,
        excluded: e.filter((x) => !x.applicable).map((x) => ({ control_id: x.control_id, justification: x.justification })) };
    },
  }),

  // ── Evidence ──
  tool({
    name: "register_evidence", role: "analyst", kind: "write",
    description: "Register an evidence item and the clauses or controls it supports. Stores a pointer (URL, path or ticket), not the file, and does not check that the location exists.",
    shape: { title: text(200), description: text().optional(), location: text(1000), requirement_ids: z.array(z.string().max(20)).min(1).max(30), system_id: id("SYS").optional(), collected_by: person, collected_on: date, valid_until: date.optional() },
    run: (a, { db }) => {
      checkRequirement(db, a.requirement_ids);
      if (a.system_id) must(db, "ai_systems", a.system_id);
      rule(a.collected_on <= today(), "collected_on cannot be in the future.");
      const t = nowIso();
      return { record: insert(db, "evidence", { id: nextId(db, "EVD"), ...a, verification: "pending", created_at: t, updated_at: t }) };
    },
  }),
  tool({
    name: "verify_evidence", role: "analyst", kind: "write", gated: true,
    description: "Record a person's check of an evidence item. The reviewer must differ from the collector. Never verify evidence on your own judgement.",
    shape: { evidence_id: id("EVD"), verified_by: person, result: z.enum(["accepted", "rejected"]), notes: text().describe("What was checked") },
    run: (a, { db }) => {
      const before = must(db, "evidence", a.evidence_id);
      rule(!samePerson(a.verified_by, before.collected_by), "The reviewer must be a different person from the collector.");
      return patch(db, "evidence", before, { verification: a.result, verified_by: a.verified_by, verified_at: nowIso(), verification_notes: a.notes });
    },
  }),
  tool({
    name: "list_evidence", role: "viewer", kind: "read",
    description: "List evidence, optionally by requirement or system. gaps_only lists requirements that apply but have no accepted, unexpired evidence.",
    shape: { requirement_id: z.string().max(20).optional(), system_id: id("SYS").optional(), gaps_only: z.boolean().default(false) },
    run: ({ requirement_id, system_id, gaps_only }, { db }) => {
      if (gaps_only) {
        const proven = verifiedRequirements(db);
        const soa = all(db, "SELECT id FROM soas ORDER BY version DESC LIMIT 1")[0];
        const excluded = new Set(soa ? soaRows(db, soa.id).filter((e) => e.applicable === false).map((e) => e.control_id) : []);
        const custom = all(db, "SELECT id FROM custom_controls").map((c) => c.id as string);
        return list([...requirementOrder, ...custom].filter((x) => !proven.has(x) && !excluded.has(x)).map((x) => ({ requirement_id: x, title: title(db, x), typical_evidence: clauseOrControl(x)?.evidence ?? [] })));
      }
      return list(all(db, "SELECT * FROM evidence WHERE (?1 IS NULL OR system_id=?1) ORDER BY id", system_id ?? null)
        .filter((e) => !requirement_id || e.requirement_ids.includes(requirement_id)).map((e) => ({ ...e, expired: Boolean(e.valid_until && e.valid_until < today()) })));
    },
  }),
];
