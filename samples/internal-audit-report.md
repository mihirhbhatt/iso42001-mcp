# Internal Audit Report: RankRight life cycle and impact

**Organization:** Northwind Talent Inc. (fictitious)  
**Exported:** 2026-12-23  
**Status:** completed  
**Lead auditor:** Marc Dubois, external auditor  
**Completed:** 2026-12-23

## Scope

Impact assessment, validation and monitoring of RankRight

Requirements: 6.1.4, 8.4, A.5.2, A.6.2.4, A.6.2.6

## Auditor independence

External contractor with no role in building or running RankRight.

## Findings

| ID | Type | Requirement ID | Description | Objective evidence |
|---|---|---|---|---|
| FND-001 | minor_nonconformity | A.6.2.6 | RankRight is in operation without a defined monitoring plan. | No plan could be shown. The Head of ML confirmed that checks are made when customers complain. |
| FND-002 | observation | A.6.2.4 | Validation reports show averages only. | Reports for the last three releases contain no results by group. |

## Corrective actions

| ID | Finding ID | Root cause | Action | Owner | Due date | Status | Effectiveness result | Verified by |
|---|---|---|---|---|---|---|---|---|
| CAR-001 | FND-001 | The release process ends at deployment and gives nobody responsibility for monitoring. | Add a monitoring gate to the life cycle procedure and assign an owner per system. | Sofia Marin, Head of ML | 2027-02-23 | open | – | – |

## Conclusion

The impact assessment process works and covers people outside the company. Operational monitoring does not yet meet requirements.
