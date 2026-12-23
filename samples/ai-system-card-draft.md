# AI System Card: RankRight

| Item | Value |
|---|---|
| ID | SYS-001 |
| Owner | Sofia Marin, Head of ML |
| Our role | provider, developer |
| Supplier | None recorded |
| Model type | Fine-tuned text embedding model with gradient boosted ranking |
| Life cycle stage | operation |
| Automation level | recommends |
| Personal data | Yes |
| Jurisdictions | Canada (Ontario), European Union |
| EU AI Act class (own assessment) | high risk annex iii |
| Impact assessment | current (IA-001) |

## What it does

Scores and ranks CVs against a job description for employer customers.

## Intended use

Help recruiters decide which applications to read first. Every application stays visible to the recruiter.

## Not to be used for

Rejecting applicants automatically below a score, or using it for jobs or countries it was not validated for.

## Who is affected

Job applicants, recruiters

## Human oversight

A recruiter reviews all applications. Scores are shown with the main factors.

## Resources

| ID | Type | Name | Description | Origin | Owner |
|---|---|---|---|---|---|
| RES-003 | computing | Cloud GPU cluster | Training and inference, Canadian region | – | Sofia Marin, Head of ML |
| RES-001 | data | Historic applications 2021–2025 | De-identified CVs with recruiter shortlisting outcomes | Three customers, under contract | Sofia Marin, Head of ML |
| RES-004 | human | ML team | Two ML engineers and one data analyst | – | Sofia Marin, Head of ML |
| RES-002 | tooling | Embedding model v3 | Open-weight base model, fine-tuned in house | Public model hub | Sofia Marin, Head of ML |

## Performance and limits

[TO COMPLETE: evaluation method, date and results, including results by relevant group]

[TO COMPLETE: known limits and conditions where it should not be relied on]

## Known risks

| ID | Title | Current level | Status |
|---|---|---|---|
| RISK-001 | Lower scores for older applicants | high | open |
| RISK-002 | Customers reject automatically by score | high | open |
| RISK-003 | Ranking quality drifts unnoticed | high | open |

## Support and reporting problems

[TO COMPLETE: contact for questions, errors and harm]

## Document control

| Item | Value |
|---|---|
| Owner | Sofia Marin, Head of ML |
| Drafted | 2026-12-23 |
| Proposed review | 2027-12-23 |
| Reference | ISO/IEC 42001:2023 |

---

DOC-002 · Version 1 · draft
