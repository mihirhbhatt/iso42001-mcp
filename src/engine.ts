import { createHash, createHmac, randomBytes, randomUUID, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { type DB, type Row, all, insert, nextId, nowIso } from "./db.js";

export type Role = "viewer" | "analyst" | "admin";
const RANK: Record<Role, number> = { viewer: 0, analyst: 1, admin: 2 };
export const canUse = (have: Role, need: Role) => RANK[have] >= RANK[need];

/** An error the caller can act on. Anything else is reported generically. */
export class RuleError extends Error {}
export function rule(condition: unknown, message: string): asserts condition {
  if (!condition) throw new RuleError(message);
}

export interface Actor { id: string; label: string; role: Role }
export interface Ctx { db: DB; actor: Actor; exportsDir: string; auditSecret: string }
export interface ToolDef {
  name: string;
  description: string;
  role: Role;
  kind: "read" | "write";
  /** Gated tools change governance state, so a person must approve the exact effect first. */
  gated?: boolean;
  schema: z.ZodObject<any>;
  run: (args: any, ctx: Ctx) => Row;
}
export function tool<S extends z.ZodRawShape>(d: Omit<ToolDef, "schema" | "run"> & {
  shape: S; run: (args: z.infer<z.ZodObject<S>>, ctx: Ctx) => Row;
}): ToolDef {
  const { shape, run, ...rest } = d;
  const full = d.gated
    ? { ...shape, proposal_id: z.uuid().optional().describe("Only after the user has seen and approved the preview: the proposal_id it returned.") }
    : shape;
  return { ...rest, schema: z.strictObject(full), run: run as ToolDef["run"] };
}

// ── API keys ────────────────────────────────────────────────────

const hashKey = (secret: string, key: string) => createHmac("sha256", secret).update("api-key:" + key).digest("hex");

export function createKey(db: DB, secret: string, label: string, role: Role, expiresAt?: string): string {
  const raw = "aims_" + randomBytes(32).toString("base64url");
  db.transaction(() => {
    if (db.prepare("SELECT 1 FROM api_keys WHERE label=?").get(label)) throw new RuleError(`A key labelled "${label}" already exists.`);
    insert(db, "api_keys", { id: nextId(db, "KEY"), label, role, key_hash: hashKey(secret, raw), created_at: nowIso(), expires_at: expiresAt ?? null });
  }).immediate();
  return raw;
}
export function authenticate(db: DB, secret: string, raw: string | undefined): Actor {
  if (!raw) throw new RuleError("ISO42001_API_KEY is not set.");
  const k = db.prepare("SELECT * FROM api_keys WHERE key_hash=?").get(hashKey(secret, raw)) as Row | undefined;
  if (!k) throw new RuleError("Unknown API key.");
  if (k.revoked_at) throw new RuleError("This API key has been revoked.");
  if (k.expires_at && k.expires_at <= nowIso()) throw new RuleError("This API key has expired.");
  return { id: k.id, label: k.label, role: k.role };
}

// ── Audit log (append-only, HMAC-chained) ───────────────────────

type Outcome = "success" | "error" | "denied" | "proposed" | "declined";
type Approval = "none" | "elicitation" | "proposal";
const auditMac = (secret: string, r: Row) => createHmac("sha256", secret)
  .update(JSON.stringify([r.seq, r.at, r.key_id, r.label, r.role, r.tool, r.outcome, r.approval, r.params, r.detail, r.prev_hash])).digest("hex");

function audit(ctx: Ctx, toolName: string, outcome: Outcome, approval: Approval, args: unknown, detail = ""): void {
  const write = () => {
    const last = ctx.db.prepare("SELECT seq, hash FROM audit_log ORDER BY seq DESC LIMIT 1").get() as Row | undefined;
    const r: Row = {
      seq: (last?.seq ?? 0) + 1, at: nowIso(), key_id: ctx.actor.id, label: ctx.actor.label, role: ctx.actor.role, tool: toolName, outcome, approval,
      params: JSON.stringify(args ?? {}, (_k, v) => (typeof v === "string" && v.length > 300 ? v.slice(0, 300) + `… [${v.length} chars]` : v)),
      detail: detail.slice(0, 500), prev_hash: last?.hash ?? "GENESIS",
    };
    r.hash = auditMac(ctx.auditSecret, r);
    insert(ctx.db, "audit_log", r);
  };
  if (ctx.db.inTransaction) write(); else ctx.db.transaction(write).immediate();
}

export function verifyAudit(db: DB, secret: string): Row {
  let prev = "GENESIS", seq = 0;
  for (const r of db.prepare("SELECT * FROM audit_log ORDER BY seq").iterate() as Iterable<Row>) {
    seq++;
    const mac = Buffer.from(auditMac(secret, r), "hex"), got = Buffer.from(r.hash, "hex");
    if (r.seq !== seq || r.prev_hash !== prev || got.length !== mac.length || !timingSafeEqual(mac, got)) {
      return { intact: false, first_bad_entry: r.seq, entries_checked: seq };
    }
    prev = r.hash;
  }
  return { intact: true, entries_checked: seq, head_hash: prev, note: "Removal of the newest entries cannot be detected from the chain alone. Record head_hash and the entry count somewhere else periodically." };
}

// ── Input hygiene ───────────────────────────────────────────────

/** Drops control characters, bidi overrides and invisible tag characters that can hide text from a human reviewer. */
function clean(v: unknown): unknown {
  if (typeof v === "string") return v.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]|\uDB40[\uDC00-\uDC7F]/g, "");
  if (Array.isArray(v)) return v.map(clean);
  if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)]));
  return v;
}

// ── Execution pipeline ──────────────────────────────────────────

const digest = (v: unknown) => createHash("sha256")
  .update(JSON.stringify(v, (k, x) => (k.endsWith("_at") ? undefined : x))).digest("hex");

class Rollback extends Error { constructor(readonly value: Row) { super(); } }
/** Runs the real handler, then rolls back: the preview is the true effect, validation included. */
function rehearse(t: ToolDef, args: Row, ctx: Ctx): Row {
  try {
    ctx.db.transaction(() => { throw new Rollback(t.run(args, ctx)); }).immediate();
  } catch (e) { if (e instanceof Rollback) return e.value; throw e; }
  throw new Error("unreachable");
}

interface Proposal { tool: string; actor: string; args: string; effect: string; expires: number }
const TTL_MS = 10 * 60_000;

export type AskHuman = (toolName: string, preview: Row) => Promise<boolean>;
export interface EngineOptions { authenticate: () => Actor; askHuman?: () => AskHuman | undefined; requireElicitation?: boolean }

export class Engine {
  private proposals = new Map<string, Proposal>();
  constructor(private base: Omit<Ctx, "actor">, private opts: EngineOptions) {}

  async execute(t: ToolDef, rawArgs: unknown): Promise<Row> {
    const ctx: Ctx = { ...this.base, actor: this.opts.authenticate() }; // re-checked per call so revocation is immediate
    let args: Row = {};
    try {
      if (!canUse(ctx.actor.role, t.role)) {
        audit(ctx, t.name, "denied", "none", rawArgs, `needs ${t.role}`);
        throw new Denied(`"${t.name}" needs the ${t.role} role; this key is ${ctx.actor.role}.`);
      }
      const { proposal_id, ...rest } = t.schema.parse(clean(rawArgs ?? {})) as Row;
      args = rest;
      if (t.kind === "read") { const out = t.run(args, ctx); audit(ctx, t.name, "success", "none", args); return out; }
      if (!t.gated) return this.commit(t, args, ctx, "none");
      return await this.gate(t, args, ctx, proposal_id);
    } catch (e) {
      if (e instanceof Denied) throw new RuleError(e.message);
      const msg = e instanceof z.ZodError ? e.issues.map((i) => `${i.path.join(".") || "input"}: ${i.message}`).join("; ") : (e as Error).message;
      audit(ctx, t.name, "error", "none", Object.keys(args).length ? args : rawArgs, msg);
      if (e instanceof RuleError || e instanceof z.ZodError) throw new RuleError(msg);
      if (/UNIQUE constraint failed/.test(msg)) throw new RuleError("A record with that name or ID already exists.");
      console.error(`[${t.name}]`, e);
      throw new RuleError("Internal error. Nothing was written. See the server log.");
    }
  }

  /** The change and its audit entry commit together, or not at all. */
  private commit(t: ToolDef, args: Row, ctx: Ctx, approval: Approval, expected?: string): Row {
    return ctx.db.transaction(() => {
      const out = t.run(args, ctx);
      rule(!expected || digest(out) === expected, "The data changed after the preview, so the approval no longer matches. Nothing was written. Request a new preview.");
      audit(ctx, t.name, "success", approval, args);
      return out;
    }).immediate();
  }

  private async gate(t: ToolDef, args: Row, ctx: Ctx, proposalId?: string): Promise<Row> {
    const ask = this.opts.askHuman?.();
    if (ask) {
      const preview = rehearse(t, args, ctx);
      if (!(await ask(t.name, preview))) {
        audit(ctx, t.name, "declined", "elicitation", args);
        return { status: "declined", message: "The user did not approve this change. Nothing was written." };
      }
      return this.commit(t, args, { ...ctx, actor: this.opts.authenticate() }, "elicitation", digest(preview));
    }
    rule(!this.opts.requireElicitation, "This server only accepts approvals through client-side confirmation (MCP elicitation), which this client does not support. Nothing was written.");

    if (!proposalId) {
      const preview = rehearse(t, args, ctx);
      for (const [k, p] of this.proposals) if (p.expires < Date.now()) this.proposals.delete(k);
      const id = randomUUID();
      this.proposals.set(id, { tool: t.name, actor: ctx.actor.id, args: digest([args]), effect: digest(preview), expires: Date.now() + TTL_MS });
      audit(ctx, t.name, "proposed", "none", args);
      return {
        status: "preview", proposal_id: id, preview,
        message: "Nothing has been written. Show this preview to the user. Only if they explicitly approve, call again with identical arguments plus this proposal_id (single use, valid 10 minutes).",
      };
    }
    const p = this.proposals.get(proposalId);
    this.proposals.delete(proposalId);
    rule(p && p.expires >= Date.now(), "Proposal not found, expired or already used. Request a new preview.");
    rule(p.tool === t.name && p.actor === ctx.actor.id && p.args === digest([args]), "The arguments differ from the approved preview. Request a new preview.");
    return this.commit(t, args, ctx, "proposal", p.effect);
  }
}
class Denied extends Error {}

export const listKeys = (db: DB) => all(db, "SELECT id,label,role,created_at,expires_at,revoked_at FROM api_keys ORDER BY id");
