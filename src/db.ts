import Database from "better-sqlite3-multiple-ciphers";
import { chmodSync } from "node:fs";

export type DB = Database.Database;
export type Row = Record<string, any>;

/** Append only: never edit a migration that has shipped. Index + 1 = schema version. */
const MIGRATIONS: string[] = [`
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE counters (prefix TEXT PRIMARY KEY, n INTEGER NOT NULL);
CREATE TABLE api_keys (
  id TEXT PRIMARY KEY, label TEXT NOT NULL UNIQUE, role TEXT NOT NULL CHECK (role IN ('viewer','analyst','admin')),
  key_hash TEXT NOT NULL UNIQUE, created_at TEXT NOT NULL, expires_at TEXT, revoked_at TEXT);
CREATE TABLE audit_log (
  seq INTEGER PRIMARY KEY, at TEXT NOT NULL, key_id TEXT NOT NULL, label TEXT NOT NULL, role TEXT NOT NULL, tool TEXT NOT NULL,
  outcome TEXT NOT NULL, approval TEXT NOT NULL, params TEXT NOT NULL, detail TEXT NOT NULL, prev_hash TEXT NOT NULL, hash TEXT NOT NULL);
CREATE TRIGGER audit_no_update BEFORE UPDATE ON audit_log BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;
CREATE TRIGGER audit_no_delete BEFORE DELETE ON audit_log BEGIN SELECT RAISE(ABORT, 'audit log is append-only'); END;

CREATE TABLE ai_systems (
  id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, description TEXT NOT NULL, intended_use TEXT NOT NULL, foreseeable_misuse TEXT,
  org_roles_json TEXT NOT NULL, lifecycle_stage TEXT NOT NULL, owner TEXT NOT NULL, supplier TEXT, model_type TEXT,
  automation_level TEXT NOT NULL, human_oversight TEXT, uses_personal_data INTEGER NOT NULL, affected_parties TEXT, jurisdictions_json TEXT NOT NULL,
  eu_ai_act_class TEXT NOT NULL, significant_change_at TEXT, significant_change_note TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE ai_resources (
  id TEXT PRIMARY KEY, system_id TEXT NOT NULL REFERENCES ai_systems(id), type TEXT NOT NULL, name TEXT NOT NULL, description TEXT NOT NULL,
  origin TEXT, owner TEXT, licence_or_legal_basis TEXT, contains_personal_data INTEGER, quality_notes TEXT, retention TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE impact_assessments (
  id TEXT PRIMARY KEY, system_id TEXT NOT NULL REFERENCES ai_systems(id), trigger TEXT NOT NULL, assessor TEXT NOT NULL,
  context TEXT NOT NULL, status TEXT NOT NULL, conclusion TEXT, conditions TEXT, approved_by TEXT, approved_at TEXT, next_review_date TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE impacts (
  id TEXT PRIMARY KEY, assessment_id TEXT NOT NULL REFERENCES impact_assessments(id), stakeholder TEXT NOT NULL, affected_party TEXT NOT NULL,
  dimension TEXT NOT NULL, scenario TEXT NOT NULL, effect TEXT NOT NULL, description TEXT NOT NULL,
  likelihood INTEGER, severity INTEGER, mitigation TEXT, created_at TEXT NOT NULL);
CREATE TABLE risks (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, system_id TEXT REFERENCES ai_systems(id), impact_id TEXT REFERENCES impacts(id),
  risk_source TEXT NOT NULL, affected_objectives_json TEXT NOT NULL, likelihood INTEGER NOT NULL,
  severity_organization INTEGER NOT NULL, severity_individuals INTEGER NOT NULL, severity_society INTEGER NOT NULL,
  residual_likelihood INTEGER, residual_severity INTEGER, owner TEXT NOT NULL, status TEXT NOT NULL, closure_reason TEXT,
  accepted_by TEXT, accepted_at TEXT, accepted_score INTEGER, acceptance_rationale TEXT, assessed_at TEXT NOT NULL,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE treatments (
  id TEXT PRIMARY KEY, risk_id TEXT NOT NULL REFERENCES risks(id), option TEXT NOT NULL, description TEXT NOT NULL, controls_json TEXT NOT NULL,
  owner TEXT NOT NULL, due_date TEXT NOT NULL, status TEXT NOT NULL, effectiveness TEXT, effectiveness_notes TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE gap_assessments (
  id TEXT PRIMARY KEY, name TEXT NOT NULL, assessor TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE requirement_statuses (
  assessment_id TEXT NOT NULL REFERENCES gap_assessments(id), requirement_id TEXT NOT NULL, status TEXT NOT NULL, notes TEXT,
  updated_at TEXT NOT NULL, PRIMARY KEY (assessment_id, requirement_id));
CREATE TABLE custom_controls (id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE soas (
  id TEXT PRIMARY KEY, version INTEGER NOT NULL UNIQUE, assessment_id TEXT REFERENCES gap_assessments(id), status TEXT NOT NULL,
  approved_by TEXT, approved_at TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE soa_entries (
  soa_id TEXT NOT NULL REFERENCES soas(id), control_id TEXT NOT NULL, applicable INTEGER, justification TEXT, implementation_status TEXT NOT NULL,
  responsible TEXT, basis TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (soa_id, control_id));
CREATE TABLE objectives (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, kind TEXT NOT NULL, annex_c_ref TEXT, system_id TEXT REFERENCES ai_systems(id), measure TEXT NOT NULL,
  target TEXT NOT NULL, current_value TEXT, actions TEXT NOT NULL, resources TEXT NOT NULL, owner TEXT NOT NULL, due_date TEXT NOT NULL,
  evaluation_method TEXT NOT NULL, status TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE incidents (
  id TEXT PRIMARY KEY, kind TEXT NOT NULL, system_id TEXT REFERENCES ai_systems(id), title TEXT NOT NULL, description TEXT NOT NULL,
  severity TEXT NOT NULL, occurred_on TEXT, reported_by TEXT, status TEXT NOT NULL, root_cause TEXT, resolution TEXT,
  communication_decision TEXT, regulator_reporting TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE evidence (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, description TEXT, location TEXT NOT NULL, requirement_ids_json TEXT NOT NULL,
  system_id TEXT REFERENCES ai_systems(id), collected_by TEXT NOT NULL, collected_on TEXT NOT NULL, valid_until TEXT,
  verification TEXT NOT NULL, verified_by TEXT, verified_at TEXT, verification_notes TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE audits (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, scope TEXT NOT NULL, requirement_ids_json TEXT NOT NULL, lead_auditor TEXT NOT NULL,
  independence_statement TEXT NOT NULL, planned_date TEXT NOT NULL, status TEXT NOT NULL, completed_on TEXT, conclusion TEXT,
  created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE findings (
  id TEXT PRIMARY KEY, source TEXT NOT NULL, audit_id TEXT REFERENCES audits(id), incident_id TEXT REFERENCES incidents(id), type TEXT NOT NULL,
  requirement_id TEXT NOT NULL, description TEXT NOT NULL, objective_evidence TEXT NOT NULL, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE corrective_actions (
  id TEXT PRIMARY KEY, finding_id TEXT NOT NULL REFERENCES findings(id), root_cause TEXT NOT NULL, correction TEXT, action TEXT NOT NULL, owner TEXT NOT NULL,
  due_date TEXT NOT NULL, status TEXT NOT NULL, effectiveness_result TEXT, verified_by TEXT, closed_on TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE reviews (
  id TEXT PRIMARY KEY, title TEXT NOT NULL, review_date TEXT NOT NULL, chair TEXT NOT NULL, attendees_json TEXT NOT NULL, status TEXT NOT NULL,
  completed_on TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE review_items (
  id TEXT PRIMARY KEY, review_id TEXT NOT NULL REFERENCES reviews(id), category TEXT NOT NULL, content TEXT NOT NULL,
  action_owner TEXT, action_due TEXT, created_at TEXT NOT NULL);
CREATE TABLE documents (
  id TEXT PRIMARY KEY, template TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, system_id TEXT REFERENCES ai_systems(id), version INTEGER NOT NULL,
  status TEXT NOT NULL, content TEXT NOT NULL, owner TEXT NOT NULL, requirement_ids_json TEXT NOT NULL, approved_by TEXT, approved_at TEXT,
  next_review_date TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE document_versions (
  document_id TEXT NOT NULL REFERENCES documents(id), version INTEGER NOT NULL, content TEXT NOT NULL, change_summary TEXT NOT NULL,
  approved_by TEXT, approved_at TEXT, archived_at TEXT NOT NULL, PRIMARY KEY (document_id, version));
CREATE INDEX i_risks_system ON risks(system_id); CREATE INDEX i_treat_risk ON treatments(risk_id);
CREATE INDEX i_ia_system ON impact_assessments(system_id); CREATE INDEX i_impacts ON impacts(assessment_id);
CREATE INDEX i_findings_audit ON findings(audit_id); CREATE INDEX i_ca_finding ON corrective_actions(finding_id);
`, `
CREATE TABLE risk_acceptances (
  id TEXT PRIMARY KEY, risk_id TEXT NOT NULL REFERENCES risks(id), accepted_by TEXT NOT NULL, accepted_at TEXT NOT NULL, rationale TEXT NOT NULL, exception_justification TEXT,
  inherent_score INTEGER, residual_score INTEGER, accepted_score INTEGER NOT NULL, threshold INTEGER, ended_at TEXT, end_reason TEXT, updated_at TEXT NOT NULL);
CREATE INDEX i_accept_risk ON risk_acceptances(risk_id);
-- Acceptances that already exist. The threshold of that time was not stored, so it stays empty.
INSERT INTO risk_acceptances SELECT printf('ACC-%03d', row_number() OVER (ORDER BY accepted_at, id)), id, accepted_by, accepted_at, acceptance_rationale, NULL,
  likelihood * max(severity_organization, severity_individuals, severity_society), residual_likelihood * residual_severity, accepted_score, NULL, NULL, NULL, accepted_at FROM risks WHERE accepted_at IS NOT NULL;
INSERT INTO counters SELECT 'ACC', count(*) FROM risk_acceptances;
CREATE TRIGGER acceptance_no_delete BEFORE DELETE ON risk_acceptances BEGIN SELECT RAISE(ABORT, 'acceptance history is permanent'); END;
CREATE TRIGGER acceptance_only_end BEFORE UPDATE ON risk_acceptances WHEN OLD.ended_at IS NOT NULL OR NEW.accepted_by<>OLD.accepted_by OR NEW.accepted_score<>OLD.accepted_score OR NEW.rationale<>OLD.rationale
  BEGIN SELECT RAISE(ABORT, 'acceptance history is permanent'); END;
`, `
CREATE TABLE framework_decisions (
  id TEXT PRIMARY KEY, decision TEXT NOT NULL CHECK (decision IN ('in_scope','watching','out_of_scope')), reason TEXT NOT NULL, decided_by TEXT NOT NULL, decided_at TEXT NOT NULL, review_date TEXT, updated_at TEXT NOT NULL);
`];

export function openDb(path: string, keyHex: string): DB {
  const db = new Database(path);
  try {
    db.pragma("cipher='sqlcipher'");
    db.pragma(`key="x'${keyHex}'"`);
    db.pragma("busy_timeout=5000");
    db.prepare("SELECT count(*) FROM sqlite_master").get();
  } catch (e) {
    db.close();
    throw new Error(`Cannot open ${path}: wrong encryption key or damaged file (${(e as Error).message}).`);
  }
  db.pragma("journal_mode=WAL");
  try { chmodSync(path, 0o600); } catch { /* not supported on some filesystems */ }
  db.pragma("foreign_keys=ON");
  db.transaction(() => {
    const v = db.pragma("user_version", { simple: true }) as number;
    if (v > MIGRATIONS.length) throw new Error("Database was created by a newer iso42001-mcp version. Upgrade the server.");
    for (let i = v; i < MIGRATIONS.length; i++) { db.exec(MIGRATIONS[i]); db.pragma(`user_version=${i + 1}`); }
  }).immediate();
  return db;
}

// ── Small record helpers. Table and column names always come from code, never from callers. ──

export const nowIso = () => new Date().toISOString();
export const today = () => { // local calendar date
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};
export function addMonths(date: string, months: number): string {
  const [y, m, d] = date.split("-").map(Number);
  const last = new Date(Date.UTC(y, m - 1 + months + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m - 1 + months, Math.min(d, last))).toISOString().slice(0, 10);
}

const BOOL = new Set(["uses_personal_data", "contains_personal_data", "applicable"]);
const JSON_COLS = new Set(["org_roles", "jurisdictions", "affected_objectives", "controls", "requirement_ids", "attendees"]);

function encode(o: Row): Row {
  const r: Row = {};
  for (const [k, v] of Object.entries(o)) {
    if (v === undefined) continue;
    if (JSON_COLS.has(k)) r[`${k}_json`] = JSON.stringify(v ?? []);
    else r[k] = typeof v === "boolean" ? Number(v) : v;
  }
  return r;
}
export function decode(row: Row): Row {
  const o: Row = {};
  for (const [k, v] of Object.entries(row)) {
    if (k.endsWith("_json")) o[k.slice(0, -5)] = JSON.parse(v);
    else o[k] = BOOL.has(k) && v !== null ? Boolean(v) : v;
  }
  return o;
}

export function nextId(db: DB, prefix: string): string {
  const { n } = db.prepare("INSERT INTO counters VALUES (?,1) ON CONFLICT(prefix) DO UPDATE SET n=n+1 RETURNING n").get(prefix) as { n: number };
  return `${prefix}-${String(n).padStart(3, "0")}`;
}
export function insert(db: DB, table: string, values: Row): Row {
  const r = encode(values);
  const keys = Object.keys(r);
  db.prepare(`INSERT INTO ${table} (${keys.join(",")}) VALUES (${keys.map(() => "?").join(",")})`).run(...keys.map((k) => r[k]));
  return values.id ? find(db, table, values.id)! : values;
}
export function find(db: DB, table: string, id: string): Row | undefined {
  const r = db.prepare(`SELECT * FROM ${table} WHERE id=?`).get(id) as Row | undefined;
  return r && decode(r);
}
export function all(db: DB, sql: string, ...params: unknown[]): Row[] {
  // The driver binds numbered placeholders (?1) by name, so pass them as an object.
  const bind = /\?\d/.test(sql) ? [Object.fromEntries(params.map((p, i) => [i + 1, p]))] : params;
  return (db.prepare(sql).all(...bind) as Row[]).map(decode);
}
/** Applies only the fields that differ and reports them, so previews show a precise diff. */
export function patch(db: DB, table: string, before: Row, values: Row): { record: Row; changes: Row } {
  const changes: Row = {};
  for (const [k, v] of Object.entries(values)) {
    if (v !== undefined && JSON.stringify(v) !== JSON.stringify(before[k])) changes[k] = { from: before[k] ?? null, to: v };
  }
  const upd = encode({ ...Object.fromEntries(Object.entries(changes).map(([k, x]) => [k, x.to])), updated_at: nowIso() });
  const keys = Object.keys(upd);
  db.prepare(`UPDATE ${table} SET ${keys.map((k) => `${k}=?`).join(",")} WHERE id=?`).run(...keys.map((k) => upd[k]), before.id);
  return { record: find(db, table, before.id)!, changes };
}
export function getMeta<T>(db: DB, key: string): T | undefined {
  const r = db.prepare("SELECT value FROM meta WHERE key=?").get(key) as { value: string } | undefined;
  return r && (JSON.parse(r.value) as T);
}
export function setMeta(db: DB, key: string, value: unknown): void {
  db.prepare("INSERT INTO meta VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").run(key, JSON.stringify(value));
}
