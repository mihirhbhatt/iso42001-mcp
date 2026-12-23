---
title: AI System Life Cycle Procedure
kind: procedure
requirements: 8.1, A.6.1.2, A.6.1.3, A.6.2.2, A.6.2.3, A.6.2.4, A.6.2.5, A.6.2.7
per_system: false
---
# AI System Life Cycle Procedure

## 1. Scope

This procedure covers AI systems that {{org}} develops, configures substantially or deploys. For bought systems, gates 2 and 3 are met through supplier evidence and our own acceptance test.

## 2. Gates

A system passes a gate only when its evidence exists and the gate owner has signed.

| Gate | Question | Required evidence | Decides |
|---|---|---|---|
| 1. Inception | Should we do this with AI? | Purpose and rationale, inventory entry, first risk and impact screening, legal check | Business owner |
| 2. Design | Is the design responsible? | Requirements including fairness, oversight, robustness and privacy; data records; design record with model choice and threat model | AI system owner |
| 3. Verification and validation | Does it work, and for whom? | Test plan with thresholds set beforehand, results including subgroups and misuse tests, known limits | Reviewer independent of the developers |
| 4. Deployment | Are we ready? | Approved impact assessment, treated risks, release checklist, user information, monitoring and rollback plan | AI system owner |
| 5. Operation | Is it still fit? | Monitoring results, incident log, change records | AI system owner |
| 6. Retirement | Can we stop safely? | Retirement plan: users informed, data and models deleted or archived, dependencies removed | AI system owner |

Gate owners by system: [TO COMPLETE: names or link to RACI]

## 3. Testing rules

- Set acceptance thresholds before you see the results.
- Test on data that represents real use and was not used in training.
- Report results for relevant groups, not only the average.
- For generative systems, also test for false statements, harmful content, prompt injection and data leakage.
- Test whether human overseers actually notice and correct bad outputs.

## 4. Changes

Treat a change of model, data, prompt, purpose, user group or autonomy as a change request. If it is significant, repeat the risk and impact assessments and return to gate 2 or 3. This includes model updates made by a supplier.

## 5. Design records

Keep the model choice and alternatives considered, architecture, versions of data, code and prompts, evaluation results, assumptions and limits.

## Document control

| Item | Value |
|---|---|
| Owner | {{owner}} |
| Drafted | {{today}} |
| Proposed review | {{next_review}} |
| Reference | ISO/IEC 42001:2023 |
