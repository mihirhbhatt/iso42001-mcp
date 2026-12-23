---
title: AI Risk Management Procedure
kind: procedure
requirements: 6.1.1, 6.1.2, 6.1.3, 8.2, 8.3
per_system: false
---
# AI Risk Management Procedure

## 1. When to assess

- before a new AI system is approved for development, purchase or use;
- when a significant change to purpose, data, model, autonomy, users or context is proposed or happens;
- after a serious incident;
- at least every 12 months.

## 2. Criteria

Score = likelihood × severity. Severity is rated separately for the organization, individuals and society, and the highest rating counts. {{criteria_note}}

| Score | Likelihood | Severity |
|---|---|---|
{{scale}}

| Level | Score |
|---|---|
| Low | 1–{{low_max}} |
| Medium | {{medium_min}}–{{medium_max}} |
| High | {{high_min}}–{{high_max}} |
| Critical | {{critical_min}}–25 |

Management may accept risks scoring {{threshold}} or less. A higher score needs a written exception.

## 3. Steps

| Step | What happens | Who | Record |
|---|---|---|---|
| Identify | Test each AI objective (such as fairness, safety, privacy) against each risk source (such as automation level, machine learning, life cycle). Include adverse impacts from the impact assessment. | System owner | Risk register |
| Analyse | Rate likelihood and the three severities. Note what the rating is based on. | System owner with specialists | Risk register |
| Evaluate | Compare with the criteria and rank. | AIMS manager | Risk register |
| Treat | Mitigate, avoid, share or retain. Name controls, compare with Annex A, add our own where needed. | Risk owner | Treatment plan, Statement of Applicability |
| Verify | Check that implemented treatments work, then set the residual score. | Someone other than the person who did the work, where practicable | Treatment record |
| Accept | Approve the plan and the residual risk. | Designated management: {{top_management}} | Acceptance record |

## 4. Escalation

Critical risks are reported to {{top_management}} within [TO COMPLETE: number of working days]. The system is not deployed, or is paused, until a decision is recorded.

## 5. Review

The AIMS manager, {{aims_manager}}, reports open, overdue and accepted risks to each management review.

## Document control

| Item | Value |
|---|---|
| Owner | {{owner}} |
| Drafted | {{today}} |
| Proposed review | {{next_review}} |
| Reference | ISO/IEC 42001:2023 |
