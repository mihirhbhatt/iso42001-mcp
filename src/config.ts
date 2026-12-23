import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";

export interface Config { home: string; dbPath: string; exportsDir: string; dbKey: string; hmacSecret: string }

const HEX64 = /^[0-9a-f]{64}$/i;

export function homeDir(): string {
  return resolve(process.env.ISO42001_HOME ?? join(homedir(), ".iso42001-mcp"));
}

/** Creates secrets on first use. Refuses to overwrite: losing the key makes the database unreadable. */
export function initConfig(home = homeDir()): Config {
  mkdirSync(home, { recursive: true, mode: 0o700 });
  const path = join(home, "secrets.json");
  if (!existsSync(path)) {
    if (existsSync(join(home, "aims.db"))) {
      throw new Error(`Found a database but no ${path}. Restore the original secrets file; a new key cannot open the existing database.`);
    }
    const secrets = { db_key: randomBytes(32).toString("hex"), hmac_secret: randomBytes(32).toString("hex") };
    writeFileSync(path, JSON.stringify(secrets, null, 2), { mode: 0o600, flag: "wx" });
  }
  return loadConfig(home);
}

export function loadConfig(home = homeDir()): Config {
  const path = join(home, "secrets.json");
  if (!existsSync(path)) throw new Error(`Not initialised: ${path} is missing. Run "iso42001-mcp init" first.`);
  const s = JSON.parse(readFileSync(path, "utf8")) as { db_key?: string; hmac_secret?: string };
  if (!HEX64.test(s.db_key ?? "") || !HEX64.test(s.hmac_secret ?? "")) {
    throw new Error(`${path} is malformed: db_key and hmac_secret must each be 64 hex characters.`);
  }
  return { home, dbPath: join(home, "aims.db"), exportsDir: join(home, "exports"), dbKey: s.db_key!, hmacSecret: s.hmac_secret! };
}
