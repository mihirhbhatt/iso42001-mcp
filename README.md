# iso42001-mcp

A local, encrypted MCP server that lets an AI assistant help you run an **ISO/IEC 42001:2023 AI management system (AIMS)**: AI inventory, impact assessments, risks, Statement of Applicability, policies, evidence, audits and management review.

The concept follows [MCP-Server-for-ISO27001](https://github.com/Sushegaad/MCP-Server-for-ISO27001). This is a separate codebase, designed around what ISO 42001 adds.

> Not affiliated with ISO or IEC. Control and clause summaries are paraphrases; buy the standard for the exact wording. The content has not been reviewed by a certified lead auditor. This is not legal or certification advice.

**Try it without installing:** open [`docs/index.html`](docs/index.html) in a browser. It is a simulation with sample data. To host it on GitHub Pages, set the Pages source to the `/docs` folder.

## Quick start

Needs Node.js 20.11 or later.

```bash
npm install
npm run build
node dist/index.js init
```

`init` creates `~/.iso42001-mcp` and prints a configuration block with your admin key. Paste it into your MCP client's configuration (for Claude Desktop: Settings → Developer → Edit Config), then restart the client.

Try:

- "Use the set_up_aims prompt to get us started."
- "Register the AI tools we use, then tell me which ones lack an impact assessment."
- "Run a gap assessment with me and build a 26-week roadmap."
- "What is still missing before a certification audit?"

[`samples/`](samples) shows real output for a fictitious company. Recreate it with `npm run demo`.

## What it covers

64 tools (19 need your approval), 20 templates, 7 guided prompts and 12 resources.

| Area | ISO 42001 | What it does |
|---|---|---|
| Readiness check | All | Compares your records with what an audit would look for, and lists gaps |
| Reference | Clauses 4–10, Annexes A and C | 32 sub-clauses, 38 controls, 11 objectives, 7 risk sources; pointers to ISO 27001 |
| Related frameworks | 4.1, 4.2 | 41 laws, standards and frameworks mapped to ISO 42001, your scope decisions, and coverage from your gap assessment |
| AI inventory | A.4 | Systems, their data, tooling, computing and people |
| Impact assessment | 6.1.4, 8.4, A.5 | Effects on individuals, groups and society, including foreseeable misuse |
| Risk | 6.1.1–6.1.3, 8.2, 8.3 | Criteria, register, treatments, effectiveness, and a permanent history of who accepted what |
| Gap assessment | All | Status per requirement, phased roadmap |
| Statement of Applicability | 6.1.3 | Versioned; traces controls to risks; supports custom controls |
| Objectives | 6.2, A.6.1.2, A.9.3 | Measures, targets, progress |
| Incidents and concerns | A.3.3, A.8.3, A.8.4 | Internal concerns, external reports, communication decisions |
| Evidence | All | Pointers to evidence, checked by a second person, with expiry; 6 fill-in evidence forms |
| Audit and improvement | 9.2, 10 | Audits, findings, corrective actions |
| Management review | 9.3 | Data pack, seven inputs, decisions |
| Documents | 7.5 | 3 policies, 7 procedures, 4 per-system records and 6 evidence forms, with versions and approval |
| Import and export | | CSV import of AI systems, risks and gap statuses; Markdown and CSV export |

## How it differs from an ISO 27001 server

- **People come first.** Impact is rated for individuals and society as well as the organization, and the worst rating counts.
- **Change triggers reassessment.** Marking a significant change makes the system's impact assessment out of date. Approving an old draft does not fix that.
- **Clauses are assessed too**, and cannot be marked not applicable. Only Annex A controls can be excluded.
- **Nothing is assumed.** The SoA pre-fills only what your risk treatments and gap assessment support. Templates mark unknown facts `[TO COMPLETE: …]` and cannot be approved until these are resolved.

## Rules the server enforces

- The impact assessment approver is not the assessor. The evidence reviewer is not the collector. The person verifying a corrective action is not its owner.
- An impact assessment needs entries for individuals, groups and society, a misuse scenario, and mitigation for severity 4 or 5.
- Residual scores need a treatment that was verified as effective. If it later proves ineffective, the residual score and acceptance are withdrawn.
- Accepting a risk above the threshold needs a written exception.
- Approved assessments and SoAs are locked. Editing an approved document creates a new draft version.

Names are compared as typed; the server cannot check who someone really is.

## Security

| Topic | Design |
|---|---|
| Storage | SQLite encrypted with SQLCipher. Secrets are in `secrets.json`, readable only by your user. **Back this file up separately; without it the data is lost.** |
| Network | None. The server uses stdio, opens no port and sends no telemetry. |
| Roles | The API key sets the role: viewer (23 tools), analyst (50) or admin (64). Tools above the role are not offered. |
| Approvals | The server runs the real change, rolls it back and shows you the effect. If the data changes before you approve, the approval is void. |
| Audit log | Append-only and hash-chained. Each change and its log entry are saved together. |

### Limits you should know

- **Approval strength depends on your client.** If the client supports MCP elicitation, you approve in the client's own dialog and the assistant cannot answer for you. If not, the assistant shows a preview and passes back a one-time ID, and a misbehaving assistant could do that without asking you. Set `ISO42001_REQUIRE_ELICITATION=true` to allow only the first method, and do not auto-approve this server's tools in your client.
- **Your assistant sees the data.** Whatever a tool returns goes to your client's model provider under its terms.
- **Exports are plain text**, in `~/.iso42001-mcp/exports`.
- **The log shows edits, not a cut-off end.** Note the `head_hash` from `verify_audit_log` elsewhere from time to time.
- Someone with full access to your user account can read the secrets file and thus the data.
- One database holds one organization. There is no HTTP or multi-user mode.

## Commands

```bash
node dist/index.js key add --label audit-reader --role viewer --expires 2027-06-30
node dist/index.js key list
node dist/index.js key revoke --label audit-reader
node dist/index.js doctor
```

`ISO42001_HOME` changes the data folder.

## Related frameworks

`list_frameworks`, `set_framework_decision` and `get_framework_coverage` answer three questions: what else could apply, what you decided about it, and how far your ISO 42001 work already gets you.

| Region | Mapped |
|---|---|
| Global | ISO/IEC 23894, TR 24028, 24029 and 27090; OECD AI Principles; UNESCO Recommendation; G7 Code of Conduct; OWASP Top 10 for LLMs |
| EU | AI Act; EN 18286; Code of Practice on AI-generated content |
| US | NIST AI RMF and AI 600-1; Financial Services AI RMF; Colorado SB 26-189 |
| Canada, federal | PIPEDA; privacy regulators' generative AI principles; voluntary generative AI code; Directive on Automated Decision-Making; OSFI E-23; securities notice 11-348; CAN/DGSI 101 |
| Ontario | AI in job postings; Enhancing Digital Security and Trust Act; AI directive; IPC and OHRC principles; Human Rights AI Impact Assessment |
| Quebec | Law 25; rules for public bodies; AMF guideline |
| Alberta, Manitoba | Protection of Privacy Act; personalized pricing; Public Sector AI Act |
| UK | Five AI regulation principles; ICO guidance |
| Singapore | Model Framework; agentic AI framework; AI Verify; FEAT |
| Australia, Japan | Guidance for AI Adoption; generative AI principles code |

- The list follows the framework pages of [aigovernance.com](https://aigovernance.com/type/framework), [tysonmartin.com](https://tysonmartin.com/feeds/blog/ai-governance-framework) and the [University of Windsor guide to Canadian AI regulation](https://uwindsor-law.libguides.com/AI/Regulation). PIPEDA, the AMF guideline and the Manitoba pricing detail were added from other sources. Bills, court rules, strategies and research are listed with the reason they are not mapped.
- **The mapping is this project's own judgement**, not an official crosswalk. "ISO part done" means the linked ISO 42001 requirements are implemented. It never means the framework is met, so each item also names the extra work.
- Of the US state laws, only Colorado's is mapped. In Canada, the private-sector privacy laws of Alberta and British Columbia, health privacy laws and human rights codes are not mapped. Two entries, for Ontario and Manitoba public bodies, are laws whose AI duties do not apply yet; they are marked so.
- Statuses were checked on 23 December 2026. To update or add one, edit `src/frameworks.ts`; `npm test` checks every reference.

## EU AI Act dates

`eu_ai_act_class` records your own classification. Following the Digital Omnibus on AI, Regulation (EU) 2026/1744, high-risk obligations apply from 2 December 2027 for Annex III systems and 2 August 2028 for Annex I products ([White & Case summary](https://www.whitecase.com/insight-alert/eu-ai-omnibus-enters-force-amending-ai-act)). ISO/IEC 42001 certification does not by itself show compliance with the Act.

## Development

```bash
npm test          # 31 tests, including full runs through a real MCP client
npm run typecheck
npm run demo      # after npm run build; rewrites samples/ and site/snapshot.json
npm run site      # rebuilds docs/index.html from site/
```

| Path | Content |
|---|---|
| `src/catalog.ts` | Clauses, controls, Annex C, crosswalks |
| `src/frameworks.ts` | Related frameworks and their mapping |
| `src/engine.ts` | Keys, roles, approvals, audit log |
| `src/tools/` | Tool definitions: schema, role and logic together |
| `templates/` | Markdown templates; edit them freely |
| `site/` | Sources of the demo page |
| `server.json` | Listing for the MCP Registry |

To publish a release, follow [RELEASING.md](RELEASING.md).

To add a tool, add one `tool({...})` entry to a file in `src/tools/`.

MIT licence.
