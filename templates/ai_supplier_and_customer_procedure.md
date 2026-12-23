---
title: AI Supplier and Customer Procedure
kind: procedure
requirements: A.10.2, A.10.3, A.10.4, 8.1
per_system: false
---
# AI Supplier and Customer Procedure

## 1. Before we buy or integrate

1. Record the intended use and register the AI system.
2. Send the AI supplier questionnaire, scaled to risk.
3. Check the answers against evidence such as test reports, certificates and documentation. A certificate must cover the service we are buying.
4. Run our own acceptance test for our use case.
5. Decide, and record conditions.

## 2. Contract terms to look for

- roles and responsibilities over the life cycle;
- whether our data is used for training, where it is processed, and when it is deleted;
- notice before a material change to the model or service, and version pinning where possible;
- known limits, evaluation results and documentation;
- incident notification deadlines;
- sub-suppliers, including the underlying model provider;
- intellectual property and indemnities;
- audit or assurance rights, and exit support.

If a supplier refuses a term we need, the gap goes into the risk register.

## 3. Shared responsibility

For each system, record who does each activity.

| Activity | {{org}} | Supplier | Customer |
|---|---|---|---|
| Training data and model testing | | | |
| Instructions and user information | | | |
| Human oversight | | | |
| Monitoring and logging | | | |
| Incident notification | | | |

[TO COMPLETE: fill in this table for each system, or link to it]

## 4. During the contract

Review suppliers of high-impact systems at least yearly, and when they change the model, suffer an incident or change ownership. If a supplier falls short, agree a correction, restrict use or exit.

## 5. Our customers

Find out what customers expect and need for responsible use: intended use, limits, oversight, data handling and support. Reflect it in design, documentation and contracts. Tell customers about material changes and incidents that affect them.

## Document control

| Item | Value |
|---|---|
| Owner | {{owner}} |
| Drafted | {{today}} |
| Proposed review | {{next_review}} |
| Reference | ISO/IEC 42001:2023 |
