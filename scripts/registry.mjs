// Keeps package.json and server.json in agreement; npm and the MCP Registry both reject mismatches.
//   node scripts/registry.mjs setup OWNER/REPO   write your GitHub details (once)
//   node scripts/registry.mjs sync               copy the version into server.json (run by "npm version")
//   node scripts/registry.mjs check              fail with a clear message if anything disagrees
import { readFileSync, writeFileSync } from "node:fs";

const read = (f) => JSON.parse(readFileSync(f, "utf8"));
const write = (f, o) => writeFileSync(f, JSON.stringify(o, null, 2) + "\n");
const pkg = read("package.json"), srv = read("server.json");
const [cmd, arg] = process.argv.slice(2);
const fail = (lines) => { console.error(lines.join("\n")); process.exit(1); };

if (cmd === "setup") {
  const [, owner, repo] = /^([A-Za-z0-9][A-Za-z0-9-]*)\/([A-Za-z0-9._-]+)$/.exec(arg ?? "") ?? [];
  if (!owner || repo.endsWith(".git")) fail(["Usage: npm run registry:setup -- OWNER/REPO   (spelled exactly as on GitHub)"]);
  const url = `https://github.com/${owner}/${repo}`;
  pkg.mcpName = srv.name = `io.github.${owner}/iso42001-mcp`;
  pkg.repository = { type: "git", url: `git+${url}.git` };
  srv.repository.url = url;
  write("package.json", pkg); write("server.json", srv);
  console.log(`Registry name: ${srv.name}`);
} else if (cmd === "sync") {
  srv.version = pkg.version;
  for (const p of srv.packages) { p.identifier = pkg.name; p.version = pkg.version; }
  write("server.json", srv);
} else if (cmd === "check") {
  if (!pkg.mcpName || srv.name.includes("YOUR-GITHUB-USERNAME")) fail(["GitHub details are not set. Run: npm run registry:setup -- OWNER/REPO, then commit."]);
  const { GITHUB_REPOSITORY: repo, GITHUB_REF_TYPE: type, GITHUB_REF_NAME: ref } = process.env, bad = [];
  const same = (what, got, want) => { if (got !== want) bad.push(`${what} is "${got}", expected "${want}".`); };
  same("server.json name", srv.name, pkg.mcpName);
  same("server.json version", srv.version, pkg.version);
  for (const p of srv.packages) { same("server.json package", p.identifier, pkg.name); same("server.json package version", p.version, pkg.version); }
  if (repo) {
    same("package.json mcpName", pkg.mcpName, `io.github.${repo.split("/")[0]}/iso42001-mcp`);
    same("package.json repository.url", pkg.repository?.url, `git+https://github.com/${repo}.git`);
    same("server.json repository.url", srv.repository.url, `https://github.com/${repo}`);
  }
  if (type === "tag") same("Git tag", ref, `v${pkg.version}`);
  if (bad.length) fail(bad);
  console.log(`${srv.name} ${srv.version}: metadata agrees.`);
} else fail(["Use setup, sync or check."]);
