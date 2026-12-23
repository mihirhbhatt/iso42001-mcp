---
title: Data Governance for AI Policy
kind: policy
requirements: A.4.3, A.7.2, A.7.3, A.7.4, A.7.5, A.7.6
per_system: false
---
# Data Governance for AI Policy

## 1. Purpose and scope

This policy sets the rules for data used by {{org}} to train, fine-tune, test, ground, prompt or operate AI systems. It covers internal, purchased, open, scraped, customer and synthetic data.

## 2. Roles

- **Dataset owner:** approves acquisition and use, and keeps the dataset record current.
- **AI system owner:** defines what data the system needs and confirms it is suitable.
- **Privacy or legal adviser:** confirms the legal basis, licence and restrictions. [TO COMPLETE: name or role]

## 3. Acquisition

Before a dataset is used, record: source; how and why it was selected; categories of data and people; licence or legal basis; prior uses; known bias and gaps; and retention. Data with an unknown origin or unclear rights is not used.

## 4. Quality

The system owner sets quality requirements before development starts. They cover at least accuracy, completeness, timeliness, and how well the data represents the people and conditions where the system will be used. Results are recorded for each dataset version. When a requirement is missed, the owner decides whether to fix, restrict or reject the data, and records why.

## 5. Provenance

Keep a lineage record from source to model: versions, transformations, who changed what, and which model versions used the data. It must be possible to find every model affected by a problem in a dataset.

## 6. Preparation

Document the criteria and methods for cleaning, labelling, sampling, normalizing and splitting data. Keep test data separate from training data. Check labelling quality and give labellers clear instructions and fair conditions.

## 7. Protection, retention and deletion

Collect only what is needed. Restrict access. De-identify where practicable. Delete data at the end of its retention period, and assess whether models trained on it must be retrained or retired.

## 8. Data entered into third-party AI

Before use, confirm in the contract whether the provider keeps our inputs or uses them for training, and record the answer in the inventory.

## Document control

| Item | Value |
|---|---|
| Owner | {{owner}} |
| Drafted | {{today}} |
| Proposed review | {{next_review}} |
| Reference | ISO/IEC 42001:2023 |
