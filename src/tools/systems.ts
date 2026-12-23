import { z } from "zod";
import { all, addMonths, insert, nextId, nowIso, patch, today } from "../db.js";
import { rule, tool } from "../engine.js";
import { date, id, impactAssessmentState, list, must, person, samePerson, score, scoreRisk, text } from "./common.js";

const STAGES = ["inception", "design_development", "verification_validation", "deployment", "operation", "retired"] as const;
const systemFields = {
  description: text(), intended_use: text(), foreseeable_misuse: text().optional().describe("Reasonably foreseeable misuse"),
  org_roles: z.array(z.enum(["provider", "developer", "user", "partner"])).min(1).describe("The organization's role for this system"),
  lifecycle_stage: z.enum(STAGES), owner: person, supplier: text(200).optional().describe("Vendor or model provider"),
  model_type: text(300).optional().describe("e.g. 'third-party LLM via API', 'gradient boosted trees'"),
  automation_level: z.enum(["assists_human", "recommends", "decides_with_human_override", "fully_automated"]),
  human_oversight: text(1000).optional(), uses_personal_data: z.boolean(), affected_parties: text(1000).optional(),
  jurisdictions: z.array(text(80)).max(30),
  eu_ai_act_class: z.enum(["undetermined", "out_of_scope", "minimal_risk", "transparency_obligations", "high_risk_annex_iii", "high_risk_annex_i", "prohibited"])
    .describe("The user's own classification. Use 'undetermined' unless they have decided; this tool gives no legal advice."),
};

export const systemTools = [
  tool({
    name: "register_ai_system", role: "analyst", kind: "write",
    description: "Add an AI system to the inventory (A.4.2). Include third-party AI tools the organization uses, not only systems it builds. Ask the user rather than guessing facts.",
    shape: { name: text(150), ...systemFields },
    run: (a, { db }) => {
      const t = nowIso();
      return { record: insert(db, "ai_systems", { id: nextId(db, "SYS"), ...a, created_at: t, updated_at: t }), next_steps: ["add_ai_resource for its data, tooling, computing and people", "create_impact_assessment", "create_risk"] };
    },
  }),
  tool({
    name: "update_ai_system", role: "analyst", kind: "write", gated: true,
    description: "Update an AI system. Set significant_change when a material change to purpose, data, model, autonomy or users is proposed or made: this flags its impact assessment and risks for reassessment (8.2, 8.4).",
    shape: { system_id: id("SYS"), ...z.object(systemFields).partial().shape, significant_change: text(1000).optional().describe("Describe the significant change") },
    run: ({ system_id, significant_change, ...values }, { db }) => {
      const before = must(db, "ai_systems", system_id);
      const r = patch(db, "ai_systems", before, { ...values, ...(significant_change && { significant_change_at: nowIso(), significant_change_note: significant_change }) });
      rule(Object.keys(r.changes).length, "Nothing would change.");
      return { ...r, ...(significant_change && { consequence: "A new impact assessment and a risk reassessment are now required for this system." }) };
    },
  }),
  tool({
    name: "list_ai_systems", role: "viewer", kind: "read",
    description: "List the AI system inventory with impact assessment state. Pass system_id for one system's full dossier: resources, assessments, risks and incidents.",
    shape: { system_id: id("SYS").optional(), lifecycle_stage: z.enum(STAGES).optional() },
    run: ({ system_id, lifecycle_stage }, { db }) => {
      if (system_id) {
        const system = must(db, "ai_systems", system_id);
        return {
          system, impact_assessment: impactAssessmentState(db, system),
          resources: all(db, "SELECT * FROM ai_resources WHERE system_id=? ORDER BY type,id", system_id),
          impact_assessments: all(db, "SELECT * FROM impact_assessments WHERE system_id=? ORDER BY id DESC", system_id),
          risks: all(db, "SELECT * FROM risks WHERE system_id=? ORDER BY id", system_id).map((r) => scoreRisk(db, r)),
          incidents: all(db, "SELECT * FROM incidents WHERE system_id=? ORDER BY id DESC", system_id),
        };
      }
      return list(all(db, "SELECT * FROM ai_systems WHERE (?1 IS NULL OR lifecycle_stage=?1) ORDER BY id", lifecycle_stage ?? null)
        .map((s) => ({ ...s, impact_assessment: impactAssessmentState(db, s) })));
    },
  }),
  tool({
    name: "add_ai_resource", role: "analyst", kind: "write",
    description: "Document a resource an AI system depends on: data (A.4.3), tooling including models (A.4.4), computing (A.4.5) or human (A.4.6).",
    shape: {
      system_id: id("SYS"), type: z.enum(["data", "tooling", "computing", "human"]), name: text(200), description: text(),
      origin: text(500).optional().describe("Source or provider; provenance for data"), owner: person.optional(),
      licence_or_legal_basis: text(500).optional(), contains_personal_data: z.boolean().optional(),
      quality_notes: text(1000).optional().describe("Quality, representativeness, known bias"), retention: text(300).optional(),
    },
    run: (a, { db }) => {
      must(db, "ai_systems", a.system_id);
      const t = nowIso();
      const missing = a.type === "data" ? (["origin", "licence_or_legal_basis", "contains_personal_data", "quality_notes", "retention"] as const).filter((k) => a[k] === undefined) : [];
      return { record: insert(db, "ai_resources", { id: nextId(db, "RES"), ...a, created_at: t, updated_at: t }), ...(missing.length && { still_undocumented: missing }) };
    },
  }),
  tool({
    name: "create_impact_assessment", role: "analyst", kind: "write",
    description: "Start an AI system impact assessment (6.1.4, 8.4, A.5): consequences for people and society, not business risk. Then record entries with add_impacts and approve it.",
    shape: { system_id: id("SYS"), assessor: person, trigger: z.enum(["new_system", "planned_review", "significant_change", "incident", "other"]), context: text(3000).describe("Technical and societal context of deployment, and applicable jurisdictions") },
    run: (a, { db }) => {
      must(db, "ai_systems", a.system_id);
      const t = nowIso();
      return { record: insert(db, "impact_assessments", { id: nextId(db, "IA"), ...a, status: "draft", created_at: t, updated_at: t }),
        coverage_needed_for_approval: ["individuals", "groups", "society", "at least one foreseeable_misuse scenario"] };
    },
  }),
  tool({
    name: "add_impacts", role: "analyst", kind: "write",
    description: "Add impact entries to a draft assessment. Cover individuals, groups and society, both intended use and foreseeable misuse. If none is found for a stakeholder, record effect 'none_identified' with the reasoning.",
    shape: {
      assessment_id: id("IA"),
      impacts: z.array(z.strictObject({
        stakeholder: z.enum(["individuals", "groups", "society"]), affected_party: text(200).describe("e.g. 'job applicants over 50'"),
        dimension: z.enum(["fairness", "privacy", "safety_and_health", "human_rights", "financial", "accessibility", "autonomy", "accountability", "transparency", "security", "environment", "economy", "democracy_and_public_debate", "culture_and_values", "other"]),
        scenario: z.enum(["intended_use", "foreseeable_misuse", "failure"]), effect: z.enum(["adverse", "beneficial", "none_identified"]),
        description: text(), likelihood: score.optional(), severity: score.optional(), mitigation: text().optional(),
      })).min(1).max(40),
    },
    run: ({ assessment_id, impacts }, { db }) => {
      rule(must(db, "impact_assessments", assessment_id).status === "draft", "Approved assessments are immutable. Create a new assessment instead.");
      return list(impacts.map((i, n) => {
        rule(i.effect !== "adverse" || (i.likelihood && i.severity), `impacts.${n}: adverse impacts need likelihood and severity (1 to 5).`);
        return insert(db, "impacts", { id: nextId(db, "IMP"), assessment_id, ...i, created_at: nowIso() });
      }));
    },
  }),
  tool({
    name: "list_impact_assessments", role: "viewer", kind: "read",
    description: "List impact assessments, or pass assessment_id for one with all its impact entries.",
    shape: { assessment_id: id("IA").optional(), system_id: id("SYS").optional() },
    run: ({ assessment_id, system_id }, { db }) => assessment_id
      ? { assessment: must(db, "impact_assessments", assessment_id), impacts: all(db, "SELECT * FROM impacts WHERE assessment_id=? ORDER BY id", assessment_id) }
      : list(all(db, "SELECT * FROM impact_assessments WHERE (?1 IS NULL OR system_id=?1) ORDER BY id DESC", system_id ?? null)),
  }),
  tool({
    name: "approve_impact_assessment", role: "admin", kind: "write", gated: true,
    description: "Approve and lock a complete impact assessment. The approver must be a different person from the assessor. Supersedes the system's earlier approved assessment.",
    shape: { assessment_id: id("IA"), approved_by: person, conclusion: z.enum(["proceed", "proceed_with_conditions", "do_not_proceed"]), conditions: text().optional(), next_review_date: date.optional().describe("Default: 12 months from today") },
    run: ({ assessment_id, ...a }, { db }) => {
      const before = must(db, "impact_assessments", assessment_id);
      rule(before.status === "draft", `${assessment_id} is already ${before.status}.`);
      rule(!samePerson(a.approved_by, before.assessor), "The approver must be a different person from the assessor.");
      rule(a.conclusion !== "proceed_with_conditions" || a.conditions, "State the conditions.");
      const next = a.next_review_date ?? addMonths(today(), 12);
      rule(next > today(), "next_review_date must be in the future.");
      const items = all(db, "SELECT * FROM impacts WHERE assessment_id=?", assessment_id);
      const missing = [
        ...["individuals", "groups", "society"].filter((s) => !items.some((i) => i.stakeholder === s)).map((s) => `no entry for ${s}`),
        ...(items.some((i) => i.scenario === "foreseeable_misuse") ? [] : ["no foreseeable_misuse scenario"]),
        ...items.filter((i) => i.effect === "adverse" && i.severity >= 4 && !i.mitigation).map((i) => `${i.id} has severity ${i.severity} but no mitigation`),
      ];
      rule(!missing.length, `Not ready for approval: ${missing.join("; ")}.`);
      db.prepare("UPDATE impact_assessments SET status='superseded' WHERE system_id=? AND status='approved'").run(before.system_id);
      const linked = new Set(all(db, "SELECT impact_id FROM risks WHERE impact_id IS NOT NULL").map((r) => r.impact_id));
      return {
        ...patch(db, "impact_assessments", before, { ...a, next_review_date: next, status: "approved", approved_at: nowIso() }), impacts: items,
        adverse_impacts_not_yet_in_risk_register: items.filter((i) => i.effect === "adverse" && !linked.has(i.id)).map((i) => i.id),
      };
    },
  }),
];
