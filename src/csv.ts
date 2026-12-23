/** RFC 4180 parser and writer. */
export function parseCsv(input: string): Record<string, string>[] {
  const rows: string[][] = [[]];
  let cell = "", quoted = false;
  const s = input.replace(/^\uFEFF/, "");
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (s[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === "," || ch === "\n") { rows.at(-1)!.push(cell); cell = ""; if (ch === "\n") rows.push([]); }
    else if (ch !== "\r") cell += ch;
  }
  if (quoted) throw new Error("Unclosed quote in CSV.");
  rows.at(-1)!.push(cell);
  const [head, ...body] = rows.filter((r) => r.some((c) => c.trim()));
  if (!head) return [];
  const keys = head.map((h) => h.trim().toLowerCase().replace(/[\s-]+/g, "_"));
  return body.map((r, n) => {
    if (r.length > keys.length) throw new Error(`Row ${n + 2} has ${r.length} cells but the header has ${keys.length}.`);
    return Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? "").trim()]));
  });
}
/** Prefixes cells that a spreadsheet would run as formulas. */
export function toCsv(rows: Record<string, unknown>[], columns: string[]): string {
  const cell = (v: unknown) => {
    let s = v === null || v === undefined ? "" : Array.isArray(v) ? v.join("; ") : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v);
    if (typeof v !== "number" && /^\s*[=+\-@]/.test(s)) s = "'" + s;
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return "\uFEFF" + [columns.join(","), ...rows.map((r) => columns.map((k) => cell(r[k])).join(","))].join("\r\n") + "\r\n";
}
export function toMdTable(rows: Record<string, unknown>[], columns: string[]): string {
  const cell = (v: unknown) => (v === null || v === undefined || v === "" ? "–" : Array.isArray(v) ? v.join(", ") : typeof v === "boolean" ? (v ? "Yes" : "No") : String(v)).replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
  const label = (k: string) => { const s = k.replace(/_/g, " "); return s === "id" ? "ID" : (s[0].toUpperCase() + s.slice(1)).replace(/ id$/, " ID"); };
  return rows.length ? [`| ${columns.map(label).join(" | ")} |`, `|${columns.map(() => "---").join("|")}|`, ...rows.map((r) => `| ${columns.map((k) => cell(r[k])).join(" | ")} |`)].join("\n") : "_None recorded._";
}
