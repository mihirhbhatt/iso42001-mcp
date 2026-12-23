/** Builds docs/index.html: one self-contained page from the real catalogue, tools, templates and demo records. */
import { readFileSync, writeFileSync } from "node:fs";
import { AREAS, CLAUSES, CONTROLS } from "../src/catalog.js";
import { CHECKED_ON, FRAMEWORKS, NOT_MAPPED, force } from "../src/frameworks.js";
import { TOOLS, VERSION } from "../src/server.js";
import { TEMPLATES } from "../src/tools/documents.js";

const read = (p: string) => readFileSync(new URL(`../site/${p}`, import.meta.url), "utf8");
const snap = JSON.parse(read("snapshot.json"));
const schema = new Map(snap.tools.map((t: any) => [t.name, t.inputSchema]));
delete snap.tools;
const data = {
  version: VERSION, areas: AREAS, clauses: CLAUSES, controls: CONTROLS, frameworks: FRAMEWORKS.map((f) => ({ ...f, force: force(f) })), notMapped: NOT_MAPPED, checkedOn: CHECKED_ON, templates: [...TEMPLATES.values()], snap,
  tools: TOOLS.map((t) => ({ name: t.name, description: t.description, role: t.role, kind: t.kind, gated: Boolean(t.gated), schema: schema.get(t.name) })),
};
const fill = (html: string, key: string, value: string) => html.split(`/*${key}*/`).join(value);
let html = read("page.html");
html = fill(html, "CSS", read("page.css"));
html = fill(html, "DATA", JSON.stringify(data).replace(/</g, "\\u003c"));
html = fill(html, "JS", read("page.js"));
writeFileSync(new URL("../docs/index.html", import.meta.url), html);
console.log(`docs/index.html, ${Math.round(html.length / 1024)} KB`);
