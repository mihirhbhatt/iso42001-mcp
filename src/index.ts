#!/usr/bin/env node
import { parseArgs } from "node:util";
import { fileURLToPath } from "node:url";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { homeDir, initConfig, loadConfig } from "./config.js";
import { nowIso, openDb } from "./db.js";
import { type Role, RuleError, authenticate, createKey, listKeys, verifyAudit } from "./engine.js";
import { TOOLS, VERSION, createServer } from "./server.js";

const HELP = `iso42001-mcp ${VERSION}

  iso42001-mcp init                       Create secrets, database and first admin key
  iso42001-mcp serve                      Run the MCP server on stdio (default)
  iso42001-mcp key add --label L --role viewer|analyst|admin [--expires YYYY-MM-DD]
  iso42001-mcp key list
  iso42001-mcp key revoke --label L
  iso42001-mcp doctor                     Check the installation

Environment:
  ISO42001_API_KEY               Key that sets the server's role
  ISO42001_HOME                  Data folder (default ~/.iso42001-mcp)
  ISO42001_REQUIRE_ELICITATION   "true" accepts approvals only through the client's own dialog`;

const self = fileURLToPath(import.meta.url);
// npx runs from a cache folder that npm may delete, so the client must call npx instead of that path.
const launch = !/[\\/]_npx[\\/]/.test(self) ? { command: process.execPath, args: [self] }
  : process.platform === "win32" ? { command: "cmd", args: ["/c", "npx", "-y", "iso42001-mcp"] }
  : { command: "npx", args: ["-y", "iso42001-mcp"] };
const clientConfig = (key: string) => JSON.stringify({ mcpServers: { iso42001: {
  ...launch,
  env: { ISO42001_API_KEY: key, ...(process.env.ISO42001_HOME && { ISO42001_HOME: homeDir() }) } } } }, null, 2);

async function main(): Promise<void> {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { label: { type: "string" }, role: { type: "string" }, expires: { type: "string" }, help: { type: "boolean", short: "h" }, version: { type: "boolean" } } });
  const [cmd = "serve", sub] = positionals;
  if (values.help) return console.log(HELP);
  if (values.version) return console.log(VERSION);

  if (cmd === "serve") {
    const cfg = loadConfig(), db = openDb(cfg.dbPath, cfg.dbKey);
    const server = createServer(cfg, db, process.env.ISO42001_API_KEY, { requireElicitation: process.env.ISO42001_REQUIRE_ELICITATION === "true" });
    // stdout carries the protocol; logs go to stderr only.
    const stop = () => { void server.close().finally(() => { db.close(); process.exit(0); }); };
    process.on("SIGINT", stop); process.on("SIGTERM", stop); process.stdin.on("end", stop);
    await server.connect(new StdioServerTransport());
    console.error(`iso42001-mcp ${VERSION} ready, data in ${cfg.home}`);
    return;
  }
  if (cmd === "init") {
    const cfg = initConfig(), db = openDb(cfg.dbPath, cfg.dbKey);
    try {
      if (listKeys(db).length) return console.log(`Already initialised in ${cfg.home}. Use "key add" for more keys.`);
      const key = createKey(db, cfg.hmacSecret, "admin", "admin");
      console.log(`Created ${cfg.home}\n\nAdd this to your MCP client's configuration. The key is shown only once:\n\n${clientConfig(key)}\n\nBack up ${cfg.home}/secrets.json separately from the database. Without it the database cannot be opened.`);
    } finally { db.close(); }
    return;
  }
  if (cmd === "key") {
    const cfg = loadConfig(), db = openDb(cfg.dbPath, cfg.dbKey);
    try {
      if (sub === "list") return console.table(listKeys(db));
      if (!values.label) throw new RuleError("--label is required.");
      if (sub === "add") {
        if (!["viewer", "analyst", "admin"].includes(values.role ?? "")) throw new RuleError("--role must be viewer, analyst or admin.");
        const exp = values.expires;
        if (exp && (!/^\d{4}-\d{2}-\d{2}$/.test(exp) || Number.isNaN(Date.parse(exp)))) throw new RuleError("--expires must be YYYY-MM-DD.");
        const key = createKey(db, cfg.hmacSecret, values.label, values.role as Role, exp && `${exp}T23:59:59.999Z`);
        return console.log(`${key}\n\nShown only once. Set it as ISO42001_API_KEY.`);
      }
      if (sub === "revoke") {
        const n = db.prepare("UPDATE api_keys SET revoked_at=? WHERE label=? AND revoked_at IS NULL").run(nowIso(), values.label).changes;
        if (!n) throw new RuleError(`No active key labelled "${values.label}".`);
        return console.log("Revoked. A running server using this key stops accepting calls immediately.");
      }
      throw new RuleError('Use "key add", "key list" or "key revoke".');
    } finally { db.close(); }
  }
  if (cmd === "doctor") {
    const cfg = loadConfig(), db = openDb(cfg.dbPath, cfg.dbKey);
    try {
      console.log(`Node ${process.version}\nData folder ${cfg.home}\nDatabase opens and decrypts: yes\nSchema version ${db.pragma("user_version", { simple: true })}\nTools ${TOOLS.length}`);
      const a = verifyAudit(db, cfg.hmacSecret);
      console.log(`Audit log intact: ${a.intact ? "yes" : `NO, first bad entry ${a.first_bad_entry}`} (${a.entries_checked} entries)`);
      if (process.env.ISO42001_API_KEY) { const k = authenticate(db, cfg.hmacSecret, process.env.ISO42001_API_KEY); console.log(`API key: valid, "${k.label}" (${k.role})`); } else console.log("API key: ISO42001_API_KEY is not set in this shell");
      if (!a.intact) process.exitCode = 1;
    } finally { db.close(); }
    return;
  }
  throw new RuleError(`Unknown command "${cmd}".\n\n${HELP}`);
}

main().catch((e: Error) => { console.error(e instanceof RuleError || !process.env.DEBUG ? `Error: ${e.message}` : e); process.exit(1); });
