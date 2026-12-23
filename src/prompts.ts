import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

const RULES = "Ask me for facts you do not have; do not invent any. Ask a few questions at a time. Show me each preview before I approve it.";

export function registerPrompts(server: McpServer): void {
  const add = (name: string, description: string, args: Record<string, string>, body: (a: Record<string, string | undefined>) => string) =>
    server.registerPrompt(name, { description, argsSchema: Object.fromEntries(Object.entries(args).map(([k, d]) => [k, z.string().optional().describe(d)])) },
      (a: Record<string, string | undefined>) => ({ messages: [{ role: "user" as const, content: { type: "text" as const, text: `${body(a)}\n\n${RULES}` } }] }));

  add("set_up_aims", "First run: profile, risk criteria, AI inventory and AI policy", {}, () => `Help me set up our ISO/IEC 42001 AI management system.
1. Read get_organization_profile. If it is not set, interview me (scope, AI roles, issues, interested parties, responsible people) and call set_organization_profile.
2. Agree risk criteria with me: set_risk_criteria.
3. Build the AI inventory: ask about systems we build, sell and use, including third-party tools. register_ai_system and add_ai_resource for each.
4. generate_document with template ai_policy, then work through its [TO COMPLETE] markers with me.
5. Finish with check_readiness and tell me the three most useful next steps.`);

  add("run_gap_assessment", "Assess all clauses and Annex A controls and produce a roadmap", { weeks: "Roadmap length in weeks (default 26)" }, (a) => `Run an ISO/IEC 42001 gap assessment with me.
1. create_gap_assessment.
2. Go clause by clause (4 to 10), then by control area (A.2 to A.10). For each group, ask what exists today and what proves it. Record with update_gap_assessment in batches. Claims without proof are 'partial' at most unless I say otherwise.
3. Offer not_applicable only for Annex A controls, with my reason.
4. generate_roadmap with weeks=${a.weeks ?? "26"}, then export_report for gap_assessment.
Report clause and control scores separately, and list what is claimed without verified evidence.`);

  add("assess_ai_impact", "Impact assessment for one AI system, feeding the risk register", { system: "System ID or name" }, (a) => `Carry out an AI system impact assessment for ${a.system ?? "a system I will choose"}.
1. Read the system's dossier with list_ai_systems. Check that intended use, foreseeable misuse and affected parties are recorded; fill gaps with me.
2. create_impact_assessment, then explore with me the effects on individuals, on groups and on society. Cover intended use, foreseeable misuse and failure, and beneficial effects too. Save with add_impacts.
3. For each adverse impact, create_risk with impact_id set, after agreeing the scores with me.
4. Ask who will approve it (not the assessor) and what they concluded, then approve_impact_assessment.`);

  add("treat_ai_risks", "Work through risks above the acceptance threshold", {}, () => `Help me treat our AI risks.
1. list_risks with above_threshold_only=true. Take them from highest to lowest.
2. For each, propose options and relevant Annex A controls with a short reason, and let me choose. add_risk_treatment.
3. For implemented treatments, ask how effectiveness was checked, then update_risk_treatment and set residual scores with update_risk.
4. For risks ready for acceptance, ask which designated manager accepts them and why, then accept_risk.`);

  add("prepare_soa", "Build and approve the Statement of Applicability", {}, () => `Prepare our Statement of Applicability.
1. Check that a gap assessment and risk treatments exist. If not, explain what the SoA would be missing.
2. generate_soa. Explain what was pre-filled and from which records.
3. Go through undecided controls by area. Suggest a draft justification only from facts in our records, and let me confirm or change it. update_soa_entries in batches.
4. When nothing is undecided, ask who approves: approve_soa, then export_report as csv and md.`);

  add("run_internal_audit", "Plan and carry out an internal audit", { scope: "Clauses, controls or systems to audit" }, (a) => `Help me run an internal audit of ${a.scope ?? "a scope we will agree"}.
1. Ask who the lead auditor is and why they are independent of the audited work. create_audit.
2. For each requirement, give me audit questions and the evidence to sample. Compare my answers with list_evidence and the records here.
3. Record what we find with record_finding, quoting objective evidence. Do not soften or inflate findings.
4. For nonconformities, find the root cause with me and create_corrective_action.
5. complete_audit with the auditor's conclusion, then export_report.`);

  add("prepare_management_review", "Compile inputs and record decisions for clause 9.3", {}, () => `Prepare our management review.
1. get_review_pack. Summarize each of the seven inputs in two or three sentences and point out what needs a decision.
2. Ask me the questions marked ask_user.
3. create_management_review, then record_review_items for each input.
4. Ask what top management decided. Record only their decisions, with owners and dates.
5. complete_management_review, then export_report.`);
}
