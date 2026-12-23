import { z } from "zod";
import { AREAS, CLAUSES, CONTROLS, CONTROL_BY_ID, OBJECTIVES, RISK_SOURCES } from "../catalog.js";
import { FRAMEWORKS } from "../frameworks.js";
import { all, getMeta, nowIso, setMeta } from "../db.js";
import { rule, tool } from "../engine.js";
import { list, person, text } from "./common.js";

const NOTE = "Summaries are paraphrases. Consult the published ISO/IEC 42001:2023 for the exact wording.";

export const referenceTools = [
  tool({
    name: "list_controls", role: "viewer", kind: "read",
    description: "Look up the 38 ISO/IEC 42001 Annex A controls. Filter by area or keyword, or pass control_id for full detail: typical evidence, ISO 27001 topics and every related framework item.",
    shape: { control_id: z.string().max(20).optional(), area: z.enum(Object.keys(AREAS) as [string, ...string[]]).optional(), search: text(100).optional() },
    run: ({ control_id, area, search }, { db }) => {
      if (control_id) {
        const x = CONTROL_BY_ID.get(control_id);
        rule(x, `"${control_id}" is not an Annex A control. IDs run from A.2.2 to A.10.4.`);
        return { ...x, area_title: AREAS[x.area].title, area_objective: AREAS[x.area].objective, related_frameworks: FRAMEWORKS.map((f) => ({ framework_id: f.id, name: f.name, items: f.items.filter((i) => i.refs.includes(x.id)).map((i) => `${i.id} ${i.title}`) })).filter((f) => f.items.length), note: NOTE + " Crosswalks are informative, not equivalence claims." };
      }
      const q = search?.toLowerCase();
      const hits = CONTROLS.filter((x) => (!area || x.area === area) && (!q || `${x.id} ${x.title} ${x.summary} ${x.evidence.join(" ")}`.toLowerCase().includes(q)));
      return { ...list(hits.map(({ id, title, area, summary, typical_relevance }) => ({ id, title, area, summary, typical_relevance }))), custom_controls: all(db, "SELECT * FROM custom_controls ORDER BY id"), note: NOTE };
    },
  }),
  tool({
    name: "list_clauses", role: "viewer", kind: "read",
    description: "List the management system requirements in clauses 4 to 10 (32 assessable sub-clauses). All are mandatory for certification; none can be excluded.",
    shape: { clause: z.string().max(10).optional().describe("Clause or prefix, e.g. '6' or '6.1.4'") },
    run: ({ clause }) => ({ ...list(CLAUSES.filter((x) => !clause || x.id === clause || x.id.startsWith(clause + "."))), note: NOTE }),
  }),
  tool({
    name: "list_risk_prompts", role: "viewer", kind: "read",
    description: "Annex C (informative) AI objectives and risk sources with prompting questions. Use it to find AI-specific risks beyond security.",
    shape: {},
    run: () => ({ objectives: OBJECTIVES, risk_sources: RISK_SOURCES, how_to: "For each AI system, ask whether each risk source could undermine each objective, for the organization, for individuals and for society. Not every combination applies." }),
  }),
  tool({
    name: "get_organization_profile", role: "viewer", kind: "read",
    description: "Read the organization's profile and AIMS scope. Check this first in a new conversation.",
    shape: {},
    run: (_a, { db }) => getMeta<object>(db, "org") ?? { status: "not_set", next_step: "Ask the user for the details, then call set_organization_profile." },
  }),
  tool({
    name: "set_organization_profile", role: "admin", kind: "write", gated: true,
    description: "Set the organization profile, AIMS scope and AI roles (clauses 4.1 to 4.3, 5.3). Replaces the whole profile. Used by generated documents.",
    shape: {
      name: text(200), jurisdictions: z.array(text(80)).min(1).max(30), scope: text(3000).describe("AIMS scope statement"),
      ai_roles: z.array(z.enum(["provider", "developer", "user", "partner"])).min(1).describe("The organization's roles for AI systems in scope"),
      context_issues: z.array(text(500)).max(40).default([]).describe("Internal and external issues (4.1)"),
      interested_parties: z.array(z.strictObject({ party: text(150), needs: text(500) })).max(40).default([]).describe("4.2"),
      top_management: person, aims_manager: person,
      other_roles: z.array(z.strictObject({ role: text(100), person })).max(30).default([]),
    },
    run: (a, { db }) => {
      const before = getMeta<object>(db, "org") ?? null;
      const profile = { ...a, updated_at: nowIso() };
      setMeta(db, "org", profile);
      return { profile, replaced: before };
    },
  }),
];
