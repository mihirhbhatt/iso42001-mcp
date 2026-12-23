import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const entry = fileURLToPath(new URL("../src/index.ts", import.meta.url));

test("init, serve over stdio, restart with data intact, doctor", async () => {
  const env = { ...process.env, ISO42001_HOME: mkdtempSync(join(tmpdir(), "aims-")) } as Record<string, string>;
  const cli = (...a: string[]) => execFileSync(process.execPath, ["--import", "tsx", entry, ...a], { env, encoding: "utf8" });
  const key = /aims_[\w-]+/.exec(cli("init"))![0];
  assert.match(cli("init"), /Already initialised/);
  if (process.platform !== "win32") assert.equal(statSync(join(env.ISO42001_HOME, "secrets.json")).mode & 0o777, 0o600);
  const session = async <T>(f: (c: Client) => Promise<T>) => {
    const c = new Client({ name: "t", version: "1" });
    await c.connect(new StdioClientTransport({ command: process.execPath, args: ["--import", "tsx", entry], env: { ...env, ISO42001_API_KEY: key }, stderr: "ignore" }));
    try { return await f(c); } finally { await c.close(); }
  };
  await session((c) => c.callTool({ name: "create_gap_assessment", arguments: { name: "Baseline", assessor: "Bo Day" } }));
  const r = await session((c) => c.callTool({ name: "list_gap_assessments", arguments: {} })) as { content: { text: string }[] };
  assert.equal(JSON.parse(r.content[0].text).items[0].name, "Baseline");
  assert.match(cli("doctor"), /Audit log intact: yes \(2 entries\)/);
  assert.throws(() => execFileSync(process.execPath, ["--import", "tsx", entry], { env: { ...env, ISO42001_API_KEY: "wrong" }, stdio: "pipe" }), /Unknown API key/);
});
