import assert from "node:assert/strict";
import { test } from "node:test";
import { AREAS, CLAUSES, CONTROLS, OBJECTIVES, RISK_SOURCES, clauseOrControl } from "../src/catalog.js";
import { parseCsv, toCsv } from "../src/csv.js";
import { addMonths } from "../src/db.js";
import { FRAMEWORKS, FRAMEWORK_BY_ID, itemState, regionMatches } from "../src/frameworks.js";
import { TEMPLATES } from "../src/tools/documents.js";

test("Annex A has exactly the 38 published control IDs", () => {
  const expected = "A.2.2 A.2.3 A.2.4 A.3.2 A.3.3 A.4.2 A.4.3 A.4.4 A.4.5 A.4.6 A.5.2 A.5.3 A.5.4 A.5.5 A.6.1.2 A.6.1.3 A.6.2.2 A.6.2.3 A.6.2.4 A.6.2.5 A.6.2.6 A.6.2.7 A.6.2.8 A.7.2 A.7.3 A.7.4 A.7.5 A.7.6 A.8.2 A.8.3 A.8.4 A.8.5 A.9.2 A.9.3 A.9.4 A.10.2 A.10.3 A.10.4".split(" ");
  assert.equal(expected.length, 38);
  assert.deepEqual(CONTROLS.map((c) => c.id), expected);
  assert.ok(CONTROLS.every((c) => AREAS[c.area] && c.evidence.length && c.summary));
});
test("clauses, Annex C and cross-references are complete and valid", () => {
  assert.equal(CLAUSES.length, 32);
  assert.equal(new Set(CLAUSES.map((c) => c.id)).size, 32);
  for (const c of CLAUSES) for (const r of c.related_controls) assert.ok(clauseOrControl(r), `${c.id} → ${r}`);
  assert.equal(Object.keys(OBJECTIVES).length, 11);
  assert.equal(Object.keys(RISK_SOURCES).length, 7);
});
test("templates only cite real requirements", () => {
  assert.equal(TEMPLATES.size, 20);
  for (const t of TEMPLATES.values()) for (const r of t.requirements) assert.ok(clauseOrControl(r), `${t.key} → ${r}`);
});
test("CSV handles quotes, newlines and formula injection", () => {
  const csv = toCsv([{ a: '=HYPERLINK("x")', b: 'He said "hi",\nbye', n: -3 }], ["a", "b", "n"]);
  assert.deepEqual(parseCsv(csv), [{ a: "'=HYPERLINK(\"x\")", b: 'He said "hi",\nbye', n: "-3" }]);
  assert.throws(() => parseCsv('a\n"open'), /Unclosed/);
});
test("addMonths clamps to month end", () => {
  assert.equal(addMonths("2026-01-31", 1), "2026-02-28");
  assert.equal(addMonths("2026-12-23", 12), "2027-12-23");
});
test("framework mappings cite real requirements and agree with the control crosswalks", () => {
  assert.equal(FRAMEWORKS.length, 41);
  assert.equal(new Set(FRAMEWORKS.map((f) => f.id)).size, 41);
  for (const f of FRAMEWORKS) {
    assert.ok(f.id.length <= 20 && f.source.startsWith("https://"), f.id);
    assert.equal(new Set(f.items.map((x) => x.id)).size, f.items.length, f.id);
    for (const x of f.items) {
      for (const r of x.refs) assert.ok(clauseOrControl(r), `${f.id} ${x.id} → ${r}`);
      assert.equal(new Set(x.refs).size, x.refs.length, `${f.id} ${x.id} repeats a reference`);
      assert.ok(x.refs.length || x.extra, `${f.id} ${x.id} needs a mapping or a note`);
    }
  }
  for (const [key, id] of [["nist_ai_rmf", "nist_ai_rmf"], ["eu_ai_act", "eu_ai_act"]] as const)
    for (const c of CONTROLS) for (const t of c.crosswalk[key]) assert.ok(FRAMEWORK_BY_ID.get(id)!.items.some((x) => x.id === t && x.refs.includes(c.id)), `${c.id} → ${t}`);
});
test("region hints match places, not look-alikes", () => {
  const hit = (...j: string[]) => FRAMEWORKS.filter((f) => f.region !== "Global" && regionMatches(f, j)).map((f) => f.region).filter((x, i, a) => a.indexOf(x) === i);
  assert.deepEqual(hit("Canada (Ontario)"), ["Canada"]);
  assert.deepEqual(hit("Canada (Ontario)", "European Union"), ["EU", "Canada"]);
  assert.deepEqual(hit("Ontario, California, USA"), ["US"]);
  const provinces = (...j: string[]) => [...new Set(FRAMEWORKS.filter((f) => f.region === "Canada" && regionMatches(f, j)).map((f) => f.province ?? "federal"))].sort();
  assert.deepEqual(provinces("Canada (Ontario)"), ["Ontario", "federal"]);
  assert.deepEqual(provinces("Québec"), ["Quebec", "federal"]);
  assert.deepEqual(provinces("Ontario", "Alberta"), ["Alberta", "Ontario", "federal"]);
  assert.deepEqual(provinces("Canada"), ["Alberta", "Manitoba", "Ontario", "Quebec", "federal"]);
  assert.deepEqual(hit("U.S."), ["US"]);
  assert.deepEqual(hit("Australia"), ["Australia"]);
  assert.deepEqual(hit("Northern Ireland"), ["UK"]);
});
test("framework item state counts partial work and ignores excluded controls", () => {
  const s: Record<string, string> = { a: "implemented", b: "partial", c: "not_applicable", d: "not_implemented" };
  const st = (...r: string[]) => itemState(r, (x) => s[x]);
  assert.deepEqual([st(), st("a", "c"), st("a", "d"), st("b"), st("c"), st("d", "z"), st("z")], ["outside_iso42001", "iso_part_done", "partly_done", "partly_done", "not_applicable", "not_started", "not_assessed"]);
});
