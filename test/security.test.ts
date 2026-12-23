import assert from "node:assert/strict";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { openDb } from "../src/db.js";
import { verifyAudit } from "../src/engine.js";
import { TOOLS } from "../src/server.js";
import { ORG, RISK, SECRET, SYSTEM, setup } from "./helpers.js";

test("database file is encrypted and rejects a wrong key", () => {
  const path = join(mkdtempSync(join(tmpdir(), "aims-")), "aims.db");
  const db = openDb(path, "1".repeat(64));
  db.prepare("INSERT INTO meta VALUES ('org','\"PlainMarker\"')").run();
  db.pragma("wal_checkpoint(TRUNCATE)"); db.close();
  const bytes = readFileSync(path);
  assert.ok(!bytes.includes("SQLite format 3") && !bytes.includes("PlainMarker"));
  assert.throws(() => openDb(path, "2".repeat(64)), /wrong encryption key/);
  openDb(path, "1".repeat(64)).close();
});
test("roles limit which tools exist, and hidden tools cannot be called", async () => {
  const v = await setup({ role: "viewer" });
  const names = (await v.client.listTools()).tools.map((t) => t.name);
  assert.equal(names.length, TOOLS.filter((t) => t.role === "viewer").length);
  assert.ok(!names.includes("accept_risk"));
  assert.match((await v.raw("accept_risk", {})).error!, /not found/i);
});
test("a revoked key stops working mid-session", async () => {
  const s = await setup();
  await s.call("list_risks");
  s.db.prepare("UPDATE api_keys SET revoked_at='2020-01-01'").run();
  assert.match((await s.raw("list_risks")).error!, /revoked/);
});
test("preview writes nothing; approval commits once; tokens cannot be reused or repurposed", async () => {
  const s = await setup();
  const p = await s.raw("set_organization_profile", ORG);
  assert.equal(p.data.status, "preview");
  assert.equal((await s.call("get_organization_profile")).status, "not_set");
  assert.match((await s.raw("set_organization_profile", { ...ORG, name: "Evil", proposal_id: p.data.proposal_id })).error!, /differ/);
  assert.match((await s.raw("set_organization_profile", { ...ORG, proposal_id: p.data.proposal_id })).error!, /already used/);
  await s.call("set_organization_profile", ORG);
  assert.equal((await s.call("get_organization_profile")).name, "Acme");
});
test("approval is void if the record changes after the preview", async () => {
  const s = await setup();
  await s.call("create_risk", RISK);
  const args = { risk_id: "RISK-001", accepted_by: "Ann Lee", rationale: "ok", exception_justification: "short term" };
  const p = await s.raw("accept_risk", args);
  await s.call("update_risk", { risk_id: "RISK-001", likelihood: 5 });
  assert.match((await s.raw("accept_risk", { ...args, proposal_id: p.data.proposal_id })).error!, /changed after the preview/);
  assert.equal((await s.call("list_risks", { risk_id: "RISK-001" })).risk.status, "open");
});
test("client dialog: the person sees the effect, and only an explicit yes commits", async () => {
  let answer: "approve" | "decline" | "unticked" = "decline", seen = "";
  const s = await setup({ human: (m) => { seen = m; return answer; }, requireElicitation: true });
  assert.equal((await s.raw("set_organization_profile", ORG)).data.status, "declined");
  assert.match(seen, /profile\.name: Acme/);
  answer = "unticked";
  assert.equal((await s.raw("set_organization_profile", ORG)).data.status, "declined");
  assert.equal((await s.call("get_organization_profile")).status, "not_set");
  answer = "approve";
  assert.equal((await s.raw("set_organization_profile", ORG)).data.profile.name, "Acme");
  const log = await s.call("query_audit_log", { tool: "set_organization_profile", outcome: "success" });
  assert.equal(log.items[0].approval, "elicitation");
});
test("strict mode refuses clients without a dialog", async () => {
  const s = await setup({ requireElicitation: true });
  assert.match((await s.raw("set_organization_profile", ORG)).error!, /does not support/);
});
test("audit log detects tampering and blocks edits", async () => {
  const s = await setup();
  await s.call("register_ai_system", SYSTEM); await s.call("list_ai_systems"); await s.call("list_risks");
  assert.equal(verifyAudit(s.db, SECRET).intact, true);
  assert.throws(() => s.db.exec("DELETE FROM audit_log"), /append-only/);
  s.db.exec("DROP TRIGGER audit_no_update; UPDATE audit_log SET tool='x' WHERE seq=2");
  assert.deepEqual([verifyAudit(s.db, SECRET).intact, verifyAudit(s.db, SECRET).first_bad_entry], [false, 2]);
});
test("unknown fields are rejected and invisible characters removed", async () => {
  const s = await setup();
  assert.match((await s.raw("register_ai_system", { ...SYSTEM, ownr: "x" })).error!, /ownr/);
  const r = await s.call("register_ai_system", { ...SYSTEM, name: "CV\u202E ranker\u0007" });
  assert.equal(r.record.name, "CV ranker");
});
