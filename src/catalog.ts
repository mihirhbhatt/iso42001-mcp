/**
 * ISO/IEC 42001:2023 reference catalogue.
 *
 * Identifiers and short titles follow the published standard. Every summary is
 * an original paraphrase, NOT the normative text: the standard is copyrighted
 * and must be consulted for the exact requirements.
 *
 * Crosswalks (ISO/IEC 27001:2022 Annex A, NIST AI RMF 1.0, EU AI Act) are
 * informative pointers to related topics, not claims of equivalence.
 */

export interface Control {
  id: string;
  title: string;
  area: string;
  summary: string;
  evidence: string[];
  /** "developer" = usually matters mainly when you build, train or modify AI. A hint, never a decision. */
  typical_relevance: "all" | "developer";
  crosswalk: { iso27001_2022: string[]; nist_ai_rmf: string[]; eu_ai_act: string[] };
}

export interface Clause {
  id: string;
  title: string;
  summary: string;
  evidence: string[];
  related_controls: string[];
}

export const AREAS: Record<string, { title: string; objective: string }> = {
  "A.2": { title: "Policies related to AI", objective: "Give AI work management direction and support that fits business needs." },
  "A.3": { title: "Internal organization", objective: "Establish accountability for how AI systems are implemented, operated and managed." },
  "A.4": { title: "Resources for AI systems", objective: "Know every resource an AI system depends on, so risks and impacts can be understood." },
  "A.5": { title: "Assessing impacts of AI systems", objective: "Assess what AI systems do to individuals, groups and societies across their life cycle." },
  "A.6": { title: "AI system life cycle", objective: "Set responsible-development objectives and define criteria for each life cycle stage." },
  "A.7": { title: "Data for AI systems", objective: "Understand the role and effect of data in AI systems." },
  "A.8": { title: "Information for interested parties of AI systems", objective: "Give interested parties what they need to understand and assess risks and impacts." },
  "A.9": { title: "Use of AI systems", objective: "Use AI systems responsibly and in line with organizational policy." },
  "A.10": { title: "Third-party and customer relationships", objective: "Know who is responsible for what when third parties are involved in the life cycle." },
};

type Row = [string, string, "all" | "developer", string, string[], string[], string[], string[]];

const rows: Row[] = [
  ["A.2.2", "AI policy", "all",
    "Have a documented policy covering how the organization develops or uses AI systems.",
    ["Approved AI policy with version and approver", "Record that it was communicated"],
    ["5.1"], ["GOVERN 1"], ["Art. 17"]],
  ["A.2.3", "Alignment with other organizational policies", "all",
    "Work out which other policies (security, privacy, quality, HR, procurement) affect or are affected by AI objectives, and keep them consistent.",
    ["Policy interaction matrix", "Cross-references in security, privacy and procurement policies"],
    ["5.1", "5.31"], ["GOVERN 1"], []],
  ["A.2.4", "Review of the AI policy", "all",
    "Review the AI policy at planned intervals, and sooner when needed, so it stays suitable and effective.",
    ["Dated review record", "Management review minutes covering the policy"],
    ["5.1"], ["GOVERN 1"], []],
  ["A.3.2", "AI roles and responsibilities", "all",
    "Define AI roles and responsibilities according to the organization's needs and allocate them to people.",
    ["RACI", "Appointment letters or role descriptions"],
    ["5.2", "5.4"], ["GOVERN 2"], ["Art. 26"]],
  ["A.3.3", "Reporting of concerns", "all",
    "Provide a process for people to report concerns about the organization's role with an AI system at any point in its life cycle.",
    ["Reporting procedure with confidentiality and non-retaliation terms", "Concern log"],
    ["6.8"], ["GOVERN 4", "GOVERN 5"], []],
  ["A.4.2", "Resource documentation", "all",
    "Identify and document the resources needed for each life cycle stage and for other relevant AI activities.",
    ["AI system inventory with linked resources", "Architecture or data-flow diagram"],
    ["5.9"], ["GOVERN 1", "MAP 4"], ["Art. 11"]],
  ["A.4.3", "Data resources", "all",
    "Document the data used by an AI system, such as its origin, categories, purpose, quality and retention.",
    ["Dataset records", "Records of data entered into third-party AI tools"],
    ["5.9", "5.12"], ["MAP 2", "MAP 4"], ["Art. 10"]],
  ["A.4.4", "Tooling resources", "all",
    "Document the tooling used for an AI system: algorithms, models, frameworks, and development and evaluation tools.",
    ["Tool and model inventory", "Model or software bill of materials"],
    ["5.9", "8.9"], ["MAP 4"], ["Art. 11"]],
  ["A.4.5", "System and computing resources", "all",
    "Document the system and computing resources used: hardware, location, capacity, and where relevant environmental effect.",
    ["Infrastructure records", "Hosting and residency details from providers"],
    ["5.9", "5.23", "8.6"], ["MAP 4", "MEASURE 2"], ["Art. 11"]],
  ["A.4.6", "Human resources", "all",
    "Document the people and competencies used to develop, deploy, operate, change, maintain and retire AI systems.",
    ["Competence matrix", "Training records"],
    ["6.3"], ["GOVERN 2", "GOVERN 3"], ["Art. 4", "Art. 26"]],
  ["A.5.2", "AI system impact assessment process", "all",
    "Establish a process for assessing potential consequences for individuals, groups and societies across the AI system life cycle.",
    ["Impact assessment procedure with triggers, roles and method"],
    ["5.34", "5.8"], ["GOVERN 4", "MAP 5"], ["Art. 9", "Art. 27"]],
  ["A.5.3", "Documentation of AI system impact assessments", "all",
    "Document impact assessment results and keep them for a defined period.",
    ["Completed and approved impact assessments", "Retention schedule"],
    ["5.33"], ["MAP 5"], ["Art. 18", "Art. 27"]],
  ["A.5.4", "Assessing AI system impact on individuals or groups of individuals", "all",
    "Assess and document potential effects on individuals and groups throughout the life cycle.",
    ["Assessment entries for individuals and groups", "Fairness, privacy and accessibility analysis"],
    ["5.34"], ["MAP 5", "MEASURE 2"], ["Art. 27"]],
  ["A.5.5", "Assessing societal impacts of AI systems", "all",
    "Assess and document potential effects on society throughout the life cycle.",
    ["Assessment entries for society", "Environmental, economic and democratic considerations"],
    [], ["MAP 5"], ["Art. 27"]],
  ["A.6.1.2", "Objectives for responsible development of AI system", "developer",
    "Identify and document objectives that guide responsible development, and build measures to reach them into the life cycle.",
    ["Development objectives with measures", "Engineering standards that reference them"],
    ["5.8"], ["GOVERN 1", "MAP 1"], ["Art. 17"]],
  ["A.6.1.3", "Processes for responsible AI system design and development", "developer",
    "Define and document the specific processes used for responsible design and development.",
    ["AI life cycle procedure with stage gates", "Human oversight and test requirements"],
    ["8.25"], ["GOVERN 1", "GOVERN 4"], ["Art. 14", "Art. 17"]],
  ["A.6.2.2", "AI system requirements and specification", "developer",
    "Specify and document requirements for new AI systems and for material enhancements to existing ones.",
    ["Requirements specification", "Business case or rationale"],
    ["8.26"], ["MAP 1", "MAP 2"], ["Art. 9", "Art. 11"]],
  ["A.6.2.3", "Documentation of AI system design and development", "developer",
    "Document design and development against objectives, requirements and specification criteria.",
    ["Design record", "Model selection rationale", "AI threat model"],
    ["8.27"], ["MAP 2", "MEASURE 2"], ["Art. 11"]],
  ["A.6.2.4", "AI system verification and validation", "developer",
    "Define and document verification and validation measures and the criteria for using them.",
    ["Test plan with acceptance thresholds", "Evaluation reports, including subgroup results"],
    ["8.29"], ["MEASURE 1", "MEASURE 2"], ["Art. 9", "Art. 15"]],
  ["A.6.2.5", "AI system deployment", "all",
    "Document a deployment plan and make sure its requirements are met before deployment.",
    ["Deployment plan with rollback", "Signed release checklist"],
    ["8.31", "8.32"], ["MANAGE 1", "MANAGE 2"], ["Art. 26"]],
  ["A.6.2.6", "AI system operation and monitoring", "all",
    "Define and document what ongoing operation needs: at least monitoring, repairs, updates and support.",
    ["Monitoring plan and results, including drift", "Support and update records"],
    ["8.16", "8.32"], ["MEASURE 2", "MEASURE 3", "MANAGE 4"], ["Art. 26", "Art. 72"]],
  ["A.6.2.7", "AI system technical documentation", "all",
    "Work out what technical documentation each category of interested party needs, and provide it in a suitable form.",
    ["System or model card", "Technical file"],
    ["5.37"], ["MEASURE 2"], ["Art. 11", "Art. 13"]],
  ["A.6.2.8", "AI system recording of event logs", "all",
    "Decide at which life cycle phases event logging is enabled; at a minimum, while the AI system is in use.",
    ["Logging configuration and retention settings", "Sample log extract"],
    ["8.15"], ["MEASURE 2", "MANAGE 4"], ["Art. 12", "Art. 19"]],
  ["A.7.2", "Data for development and enhancement of AI system", "developer",
    "Define, document and implement data management processes for developing AI systems.",
    ["Data management procedure", "Data governance roles"],
    ["5.12", "8.33"], ["MAP 2", "MEASURE 2"], ["Art. 10"]],
  ["A.7.3", "Acquisition of data", "developer",
    "Determine and document how data used in AI systems is acquired and selected.",
    ["Acquisition records with licence or legal basis", "Selection rationale"],
    ["5.32", "5.34"], ["MAP 4"], ["Art. 10"]],
  ["A.7.4", "Quality of data for AI systems", "developer",
    "Define and document data quality requirements and make sure data used to develop and operate the system meets them.",
    ["Data quality criteria and results", "Bias and representativeness checks"],
    [], ["MEASURE 2"], ["Art. 10"]],
  ["A.7.5", "Data provenance", "developer",
    "Define and document a process for recording the provenance of data over the life cycles of the data and the AI system.",
    ["Lineage records", "Dataset version history"],
    ["5.33"], ["MAP 4", "MEASURE 2"], ["Art. 10"]],
  ["A.7.6", "Data preparation", "developer",
    "Define and document criteria for choosing data preparation methods, and the methods used.",
    ["Preparation and labelling specification", "Pipeline records"],
    ["8.11"], ["MEASURE 2"], ["Art. 10"]],
  ["A.8.2", "System documentation and information for users", "all",
    "Determine what information users need about the AI system and provide it.",
    ["User guide or notice covering purpose, limits and oversight", "Disclosure that AI is in use"],
    ["5.37"], ["GOVERN 5", "MANAGE 4"], ["Art. 13", "Art. 50"]],
  ["A.8.3", "External reporting", "all",
    "Give interested parties a way to report adverse impacts of the AI system.",
    ["Public contact or complaint channel", "Log of external reports"],
    ["5.24"], ["GOVERN 5", "MEASURE 3"], []],
  ["A.8.4", "Communication of incidents", "all",
    "Determine and document a plan for communicating incidents to users of the AI system.",
    ["Incident communication plan", "Records of notifications sent"],
    ["5.24", "5.26"], ["MANAGE 4"], ["Art. 73"]],
  ["A.8.5", "Information for interested parties", "all",
    "Determine and document obligations to report information about the AI system to interested parties.",
    ["Register of reporting obligations", "Regulator or customer reporting records"],
    ["5.5", "5.31"], ["GOVERN 1", "GOVERN 5"], ["Art. 26", "Art. 73"]],
  ["A.9.2", "Processes for responsible use of AI systems", "all",
    "Define and document processes for responsible use of AI systems.",
    ["Acceptable use policy", "Use-case approval records"],
    ["5.10"], ["GOVERN 1", "MAP 3"], ["Art. 26"]],
  ["A.9.3", "Objectives for responsible use of AI system", "all",
    "Identify and document objectives that guide responsible use of AI systems.",
    ["Use objectives with measures", "Progress reports"],
    [], ["GOVERN 1", "MAP 1"], []],
  ["A.9.4", "Intended use of the AI system", "all",
    "Make sure the AI system is used according to its intended uses and accompanying documentation.",
    ["Intended use statement per system", "Usage monitoring and exception records"],
    ["5.10"], ["MAP 1", "MANAGE 4"], ["Art. 14", "Art. 26"]],
  ["A.10.2", "Allocating responsibilities", "all",
    "Allocate life cycle responsibilities between the organization, partners, suppliers, customers and third parties.",
    ["Shared-responsibility matrix", "Contract clauses"],
    ["5.19", "5.20"], ["GOVERN 2", "GOVERN 6"], ["Art. 25"]],
  ["A.10.3", "Suppliers", "all",
    "Run a process that makes sure services, products and materials from suppliers fit the organization's approach to responsible AI.",
    ["AI supplier due diligence", "Periodic supplier review"],
    ["5.19", "5.21", "5.22"], ["GOVERN 6", "MANAGE 3"], ["Art. 25"]],
  ["A.10.4", "Customers", "all",
    "Make sure the approach to responsible development and use takes customer expectations and needs into account.",
    ["Customer requirements record", "Customer terms and AI documentation"],
    [], ["GOVERN 5", "MAP 1"], ["Art. 13"]],
];

export const CONTROLS: Control[] = rows.map(([id, title, typical_relevance, summary, evidence, iso, nist, eu]) => ({
  id, title, area: id.split(".").slice(0, 2).join("."), summary, evidence, typical_relevance,
  crosswalk: { iso27001_2022: iso, nist_ai_rmf: nist, eu_ai_act: eu },
}));

export const CONTROL_BY_ID = new Map(CONTROLS.map((c) => [c.id, c]));

const c = (id: string, title: string, summary: string, evidence: string[], related_controls: string[] = []): Clause =>
  ({ id, title, summary, evidence, related_controls });

/** Assessable sub-clauses. Unlike Annex A controls, none of these can be excluded. */
export const CLAUSES: Clause[] = [
  c("4.1", "Understanding the organization and its context", "Identify external and internal issues that affect the AIMS, and the organization's role (e.g. provider, developer, user) for its AI systems. Consider whether climate change is a relevant issue (2024 amendment to management system standards).", ["Context register", "Stated AI roles"], ["A.2.3"]),
  c("4.2", "Understanding the needs and expectations of interested parties", "Identify interested parties, their relevant requirements, and which of these the AIMS will address.", ["Interested-party register"], ["A.8.5", "A.10.4"]),
  c("4.3", "Determining the scope of the AI management system", "Set and document the boundaries and applicability of the AIMS.", ["Documented scope statement"]),
  c("4.4", "AI management system", "Establish, run, maintain, improve and document the AIMS and its interacting processes.", ["Process map or AIMS manual"]),
  c("5.1", "Leadership and commitment", "Top management shows commitment: aligned policy and objectives, resources, and integration into business processes.", ["Management decisions and budget approvals"]),
  c("5.2", "AI policy", "Top management sets a documented policy that fits the organization's purpose, frames objectives, and commits to meeting requirements and improving.", ["Approved and communicated AI policy"], ["A.2.2", "A.2.4"]),
  c("5.3", "Roles, responsibilities and authorities", "Assign and communicate responsibility for AIMS conformity and for reporting on its performance.", ["RACI", "Appointment records"], ["A.3.2"]),
  c("6.1.1", "Actions to address risks and opportunities: general", "Set AI risk criteria, determine risks and opportunities in light of domain, intended use and context, and plan actions.", ["Risk criteria", "Planned actions"]),
  c("6.1.2", "AI risk assessment", "Define a repeatable process that identifies, analyses and evaluates AI risks, including consequences for the organization, individuals and societies.", ["Risk assessment procedure", "Risk register"], ["A.5.2"]),
  c("6.1.3", "AI risk treatment", "Choose treatments, determine necessary controls, compare them with Annex A, produce a Statement of Applicability and a treatment plan, and get management approval for the plan and residual risks.", ["Statement of Applicability", "Risk treatment plan", "Residual risk acceptance"]),
  c("6.1.4", "AI system impact assessment", "Define a process that assesses potential consequences of deployment, intended use and foreseeable misuse for individuals, groups and societies. Feed the results into the risk assessment.", ["Impact assessment procedure", "Impact assessment records"], ["A.5.2", "A.5.3", "A.5.4", "A.5.5"]),
  c("6.2", "AI objectives and planning to achieve them", "Set AI objectives, measurable where practicable, with actions, resources, owners, dates and evaluation methods.", ["Objectives register with progress"], ["A.6.1.2", "A.9.3"]),
  c("6.3", "Planning of changes", "Carry out changes to the AIMS in a planned way.", ["AIMS change records"]),
  c("7.1", "Resources", "Determine and provide the resources the AIMS needs.", ["Budget and resource plan"], ["A.4.2", "A.4.3", "A.4.4", "A.4.5", "A.4.6"]),
  c("7.2", "Competence", "Make sure people affecting AI performance are competent, act on gaps, and keep evidence.", ["Competence matrix", "Training records"], ["A.4.6"]),
  c("7.3", "Awareness", "Make people aware of the AI policy, their contribution, and the implications of not conforming.", ["Awareness attendance or acknowledgements"]),
  c("7.4", "Communication", "Decide what is communicated about the AIMS, when, to whom and how.", ["Communication plan"], ["A.8.2", "A.8.5"]),
  c("7.5.1", "Documented information: general", "Hold the documents the standard requires and those the organization needs for an effective AIMS.", ["Document register"]),
  c("7.5.2", "Creating and updating documented information", "Identify, format, review and approve documents appropriately.", ["Version and approval history"]),
  c("7.5.3", "Control of documented information", "Keep documents available, suitable and protected; control distribution, storage, changes, retention and external documents.", ["Document control procedure", "Access settings"]),
  c("8.1", "Operational planning and control", "Plan and control the processes needed to meet requirements, control planned changes and externally provided processes, and check selected controls work.", ["Operating records", "Change records"], ["A.6.1.3", "A.10.3"]),
  c("8.2", "AI risk assessment (operation)", "Perform risk assessments at planned intervals and when significant changes are proposed or occur; keep results.", ["Dated risk assessments"]),
  c("8.3", "AI risk treatment (operation)", "Carry out the treatment plan, verify it works, and re-treat where it does not; keep results.", ["Treatment status and effectiveness checks"]),
  c("8.4", "AI system impact assessment (operation)", "Perform impact assessments at planned intervals and when significant changes are proposed; keep results.", ["Dated impact assessments"], ["A.5.2", "A.5.3", "A.5.4", "A.5.5"]),
  c("9.1", "Monitoring, measurement, analysis and evaluation", "Decide what is measured, how and when; evaluate AIMS performance and effectiveness.", ["Metrics and evaluation reports"], ["A.6.2.6"]),
  c("9.2.1", "Internal audit: general", "Audit at planned intervals to check the AIMS conforms and is effectively implemented.", ["Internal audit reports"]),
  c("9.2.2", "Internal audit programme", "Plan an audit programme with criteria, scope, objective and impartial auditors, and reporting to management.", ["Audit programme", "Auditor independence record"]),
  c("9.3.1", "Management review: general", "Top management reviews the AIMS at planned intervals.", ["Review schedule"]),
  c("9.3.2", "Management review inputs", "Cover previous actions, changes in issues and interested-party needs, performance trends (nonconformities, monitoring, audits), and improvement opportunities.", ["Review pack"]),
  c("9.3.3", "Management review results", "Record decisions on improvement and on changes to the AIMS.", ["Minutes with decisions and actions"]),
  c("10.1", "Continual improvement", "Continually improve the suitability, adequacy and effectiveness of the AIMS.", ["Improvement log"]),
  c("10.2", "Nonconformity and corrective action", "React to nonconformities, address causes, review effectiveness, and keep records.", ["Corrective action records"], ["A.8.4"]),
];
export const CLAUSE_BY_ID = new Map(CLAUSES.map((x) => [x.id, x]));

/** Annex C (informative). */
export const OBJECTIVES: Record<string, string> = {
  "C.2.1": "Accountability", "C.2.2": "AI expertise",
  "C.2.3": "Availability and quality of training and test data", "C.2.4": "Environmental impact",
  "C.2.5": "Fairness", "C.2.6": "Maintainability", "C.2.7": "Privacy", "C.2.8": "Robustness",
  "C.2.9": "Safety", "C.2.10": "Security", "C.2.11": "Transparency and explainability",
};
export const RISK_SOURCES: Record<string, { title: string; prompts: string[] }> = {
  "C.3.1": { title: "Complexity of environment", prompts: ["Will it meet inputs or situations it was not tested on?", "Do users behave differently from the test population?"] },
  "C.3.2": { title: "Lack of transparency and explainability", prompts: ["Can an affected person get a meaningful explanation?", "Does the vendor disclose limits and training data?"] },
  "C.3.3": { title: "Level of automation", prompts: ["Can a person realistically spot and override a bad output?", "Is there automation bias or a rubber-stamp review?"] },
  "C.3.4": { title: "Risk sources related to machine learning", prompts: ["Could data be biased, stale, poisoned or unlawfully obtained?", "Can the model drift, hallucinate or be manipulated by prompts?"] },
  "C.3.5": { title: "System hardware issues", prompts: ["Does behaviour change between training and serving hardware?", "What happens if compute fails or is constrained?"] },
  "C.3.6": { title: "System life cycle issues", prompts: ["Are design, deployment, maintenance or retirement controls weak?", "Can the vendor change the model without notice?"] },
  "C.3.7": { title: "Technology readiness", prompts: ["Is the technology new, with unknown failure modes?", "Is it so familiar that people stopped checking it?"] },
};

export const REVIEW_INPUTS = {
  previous_actions: "Status of actions from previous reviews",
  context_changes: "Changes in external and internal issues",
  interested_party_changes: "Changes in needs and expectations of interested parties",
  nonconformities: "Trends in nonconformities and corrective actions",
  monitoring_results: "Trends in monitoring and measurement results",
  audit_results: "Trends in audit results",
  improvement_opportunities: "Opportunities for continual improvement",
} as const;
export const REVIEW_OUTPUTS = {
  improvement_decision: "Decisions on continual improvement opportunities",
  aims_change_decision: "Decisions on any need for changes to the AIMS",
} as const;

export function clauseOrControl(id: string) {
  return CONTROL_BY_ID.get(id) ?? CLAUSE_BY_ID.get(id);
}
