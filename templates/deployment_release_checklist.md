---
title: AI Deployment Release Checklist
kind: record
requirements: A.6.2.4, A.6.2.5, A.6.2.6, A.6.2.8, A.8.2
per_system: true
---
# AI Deployment Release Checklist: {{sys.name}} ({{sys.id}})

Record **Yes**, **No** or **N/A** with a reference to the evidence. Any **No** needs a decision by the system owner.

| # | Check | Result and evidence |
|---|---|---|
| 1 | Impact assessment is current. System record says: {{ia_state}} | [TO COMPLETE: 1] |
| 2 | Risks above the threshold are treated and residual risks accepted | [TO COMPLETE: 2] |
| 3 | Validation met thresholds that were set beforehand, including for relevant groups | [TO COMPLETE: 3] |
| 4 | Misuse and security tests done | [TO COMPLETE: 4] |
| 5 | Differences between test and production environments assessed | [TO COMPLETE: 5] |
| 6 | Human oversight works in practice and staff are trained | [TO COMPLETE: 6] |
| 7 | User information published, including limits and disclosure of AI use | [TO COMPLETE: 7] |
| 8 | Monitoring, thresholds and alerts are live | [TO COMPLETE: 8] |
| 9 | Event logging is on, with retention set | [TO COMPLETE: 9] |
| 10 | Rollback or stop tested | [TO COMPLETE: 10] |
| 11 | Channel for reporting adverse impacts is live | [TO COMPLETE: 11] |
| 12 | Legal, contract and licence checks done for: {{sys.jurisdictions}} | [TO COMPLETE: 12] |

## Open risks at release

{{sys_risks}}

## Decision

[TO COMPLETE: go, go with conditions, or no-go; decided by; date]

## Document control

| Item | Value |
|---|---|
| Owner | {{owner}} |
| Drafted | {{today}} |
| Proposed review | {{next_review}} |
| Reference | ISO/IEC 42001:2023 |
