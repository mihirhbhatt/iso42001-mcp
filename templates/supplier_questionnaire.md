---
title: AI Supplier Questionnaire
kind: record
requirements: A.10.2, A.10.3
per_system: true
---
# AI Supplier Questionnaire: {{sys.name}} ({{sys.id}})

**From:** {{org}}  
**Supplier:** {{sys.supplier}}  
**Our intended use:** {{sys.intended_use}}

Please answer each question and attach evidence. "Not available" is a valid answer; please say why.

## A. Governance

1. Do you hold ISO/IEC 42001 certification or equivalent assurance? Which services does it cover?
2. Who is accountable for AI risk in your organization?
3. Have you assessed the impact of this system on individuals, groups and society? Please share a summary.

## B. System

4. What are the intended uses, prohibited uses and known limits?
5. Which underlying models and sub-suppliers does it rely on?
6. How was it evaluated? Please share methods and results, including results by group.
7. How do you defend against prompt injection, data poisoning, model theft and leakage?

## C. Data

8. Where did the training data come from, and on what legal basis or licence?
9. Do you keep our inputs and outputs, or use them for training? Can this be switched off?
10. Where is our data processed, how long is it kept, and how is it deleted?

## D. Operation

11. How and when do you announce model changes? Can we pin a version?
12. What logs can we access, and for how long?
13. How quickly will you tell us about an incident that affects us?
14. What support do you give for human oversight and for explaining outputs?

## E. Responsibility

15. Which life cycle responsibilities are yours, and which do you expect to be ours?
16. What indemnities do you offer for intellectual property and for harm?

## Review by {{org}}

[TO COMPLETE: reviewer, date, evidence checked, gaps found, decision and conditions]

## Document control

| Item | Value |
|---|---|
| Owner | {{owner}} |
| Drafted | {{today}} |
| Proposed review | {{next_review}} |
| Reference | ISO/IEC 42001:2023 |
