---
title: AI Monitoring and Event Logging Procedure
kind: procedure
requirements: 9.1, A.6.2.6, A.6.2.8, A.9.4
per_system: false
---
# AI Monitoring and Event Logging Procedure

## 1. Monitoring plan

Each AI system in operation has a plan that states what is measured, how, how often, the threshold, and who acts.

| Area | Examples of measures |
|---|---|
| Performance | Accuracy or task success, error rate, false statements found in sampled outputs |
| Drift | Change in inputs or outputs compared with the validation baseline |
| Fairness | Outcome differences between relevant groups |
| Human oversight | Override rate, review time, errors that reviewers missed |
| Use | Use outside the intended purpose, volume per user group |
| Security | Prompt injection attempts, data leakage, unusual access |
| Service | Availability, latency, cost, supplier changes |

Thresholds and frequency per system: [TO COMPLETE: link to monitoring plans]

## 2. When a threshold is crossed

1. The system owner is alerted and records the event.
2. They decide to continue, restrict, roll back or stop.
3. Harm or possible harm is handled as an AI incident.
4. If the cause is a significant change, repeat the risk and impact assessments.

## 3. Event logs

Logging is on at least while the system is in use. Logs record, as far as relevant and lawful: time, user or calling system, system and model version, input reference, output or decision, human override, and errors.

- Log content that identifies people only when needed, and protect it accordingly.
- Protect logs against change and restrict access.
- Keep logs for [TO COMPLETE: retention period, checked against legal requirements].

## 4. Maintenance and support

Repairs, updates and support requests are recorded. Users are told about changes that affect how they should use the system.

## 5. Reporting

System owners report results to the AIMS manager, {{aims_manager}}, every quarter. Trends go to management review.

## Document control

| Item | Value |
|---|---|
| Owner | {{owner}} |
| Drafted | {{today}} |
| Proposed review | {{next_review}} |
| Reference | ISO/IEC 42001:2023 |
