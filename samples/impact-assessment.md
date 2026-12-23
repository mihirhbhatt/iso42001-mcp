# AI System Impact Assessment: RankRight

**Organization:** Northwind Talent Inc. (fictitious)  
**Exported:** 2026-12-23  
**System:** SYS-001  
**Status:** approved  
**Assessor:** Sofia Marin, Head of ML  
**Approved by:** Priya Nair, CEO  
**Next review:** 2027-12-23

## Intended use

Help recruiters decide which applications to read first. Every application stays visible to the recruiter.

## Context

Used by employers in Canada and the EU to order applications. Applicants usually do not choose to be ranked and may not know about it.

## Impacts

| ID | Stakeholder | Affected party | Dimension | Scenario | Effect | Description | Likelihood | Severity | Mitigation |
|---|---|---|---|---|---|---|---|---|---|
| IMP-001 | individuals | Applicants ranked low | fairness | intended_use | adverse | A suitable person is read late or never because the CV format or wording is unusual. | 4 | 4 | Keep all applications visible; prompt recruiters to sample low-ranked CVs. |
| IMP-002 | individuals | All applicants | transparency | intended_use | adverse | Applicants do not know that a ranking tool is used and cannot question it. | 4 | 3 | Supply notice text and an objection route to customers. |
| IMP-003 | groups | Applicants over 50 and people with career breaks | fairness | intended_use | adverse | Under-representation in training data can lower their scores as a group. | 3 | 5 | Subgroup testing at each release, with a limit on selection rate differences. |
| IMP-004 | groups | Applicants for jobs where it was not validated | human_rights | foreseeable_misuse | adverse | An employer rejects everyone below a cut-off score without review. | 3 | 5 | Block automatic rejection in the product and forbid it in the contract. |
| IMP-005 | society | Labour market | economy | intended_use | adverse | Many employers using the same ranking could shut the same people out repeatedly. | 2 | 4 | Monitor selection patterns across customers each year. |
| IMP-006 | individuals | Applicants | economy | intended_use | beneficial | Faster replies when there are many applications. | – | – | – |

## Conclusion

Proceed with conditions

Conditions: Block automatic rejection before the next EU release.
