import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { ElicitRequestSchema } from "@modelcontextprotocol/sdk/types.js";
import { openDb } from "../src/db.js";
import { type Role, createKey } from "../src/engine.js";
import { createServer } from "../src/server.js";

export const SECRET = "a".repeat(64);
export type Answer = "approve" | "decline" | "unticked";

/** A real MCP client and server joined in memory. `human` simulates a client with an approval dialog. */
export async function setup(o: { role?: Role; human?: (message: string) => Answer | Promise<Answer>; requireElicitation?: boolean; db?: ReturnType<typeof openDb> } = {}) {
  const db = o.db ?? openDb(join(mkdtempSync(join(tmpdir(), "aims-")), "aims.db"), "b".repeat(64));
  const role = o.role ?? "admin";
  const key = createKey(db, SECRET, `${role}-${Math.random()}`, role);
  const exportsDir = mkdtempSync(join(tmpdir(), "aims-"));
  const server = createServer({ hmacSecret: SECRET, exportsDir }, db, key, { requireElicitation: o.requireElicitation });
  const client = new Client({ name: "test", version: "1" }, { capabilities: o.human ? { elicitation: {} } : {} });
  if (o.human) client.setRequestHandler(ElicitRequestSchema, async (r) => {
    const a = await o.human!(r.params.message);
    return a === "decline" ? { action: "decline" } : { action: "accept", content: { approve: a === "approve" } };
  });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await Promise.all([server.connect(a), client.connect(b)]);
  const raw = async (name: string, args: object = {}) => {
    const r = (await client.callTool({ name, arguments: args as Record<string, unknown> })) as { isError?: boolean; content: { text: string }[] };
    return { error: r.isError ? r.content[0].text : undefined, data: r.isError ? undefined : JSON.parse(r.content[0].text) };
  };
  /** Calls a tool, approving the preview when it is gated. Throws on errors. */
  const call = async (name: string, args: object = {}): Promise<any> => {
    let r = await raw(name, args);
    if (r.data?.status === "preview") r = await raw(name, { ...args, proposal_id: r.data.proposal_id });
    if (r.error) throw new Error(r.error);
    return r.data;
  };
  return { db, client, server, raw, call, exportsDir };
}

export const ORG = { name: "Acme", jurisdictions: ["Canada"], scope: "All AI", ai_roles: ["user"], context_issues: ["New rules"], interested_parties: [{ party: "Clients", needs: "Fairness" }], top_management: "Ann Lee, CEO", aims_manager: "Bo Day" };
export const SYSTEM = { name: "CV ranker", description: "Ranks CVs", intended_use: "Shortlisting", org_roles: ["provider"], lifecycle_stage: "operation", owner: "Kim Roe", automation_level: "recommends", uses_personal_data: true, jurisdictions: ["Canada"], eu_ai_act_class: "undetermined" };
export const RISK = { title: "Bias", description: "Unequal ranking", risk_source: "C.3.4", affected_objectives: ["C.2.5"], likelihood: 4, severity_organization: 2, severity_individuals: 5, severity_society: 3, owner: "Kim Roe" };
export const IMPACTS = [
  { stakeholder: "individuals", affected_party: "Applicants", dimension: "fairness", scenario: "intended_use", effect: "adverse", description: "Unfair rejection", likelihood: 3, severity: 4, mitigation: "Human review" },
  { stakeholder: "groups", affected_party: "Older applicants", dimension: "fairness", scenario: "foreseeable_misuse", effect: "adverse", description: "Auto-reject by score", likelihood: 2, severity: 3 },
  { stakeholder: "society", affected_party: "Labour market", dimension: "economy", scenario: "intended_use", effect: "none_identified", description: "Low volume" },
];
