/**
 * Other AI laws, standards and frameworks, mapped to ISO/IEC 42001:2023.
 *
 * `refs` says which ISO 42001 clauses and controls produce work you can reuse. It is a judgement
 * made for this project, not an official crosswalk and not a claim of equivalence.
 * `extra` names what ISO 42001 does not give you. An item without refs is not covered at all.
 * Titles are short paraphrases. Statuses were checked on CHECKED_ON and will go out of date.
 */
import { CONTROLS } from "./catalog.js";

export const CHECKED_ON = "2026-12-23";
export interface FrameworkItem { id: string; title: string; refs: string[]; extra?: string }
export interface Framework {
  id: string; name: string; publisher: string; region: string; type: "law" | "directive" | "supervisory" | "standard" | "framework" | "code" | "guidance";
  /** Whether it imposes duties today on the organizations it covers. */
  binding: boolean; province?: string; sector?: "public" | "finance"; status: string; applies_when: string; source: string; items: FrameworkItem[];
}

/** Plain label for how much force it has. */
export const force = (f: Framework) => (f.binding ? (f.type === "directive" ? "binding on government" : "law") : f.type === "law" ? "law, no AI duties yet" : f.type === "supervisory" ? "regulator's expectations" : "voluntary");

const i = (id: string, title: string, refs = "", extra?: string): FrameworkItem => ({ id, title, refs: refs.split(" ").filter(Boolean), ...(extra && { extra }) });
/** Adds the controls that already point at this topic in the control catalogue, so both directions always agree. */
const from = (key: "nist_ai_rmf" | "eu_ai_act", items: FrameworkItem[]) => items.map((x) => ({ ...x, refs: [...x.refs, ...CONTROLS.filter((c) => c.crosswalk[key].includes(x.id)).map((c) => c.id)] }));

export const FRAMEWORKS: Framework[] = [
  {
    id: "eu_ai_act", name: "EU AI Act", publisher: "European Union, Regulation (EU) 2024/1689 as amended by (EU) 2026/1744", region: "EU", type: "law", binding: true,
    status: "In force. Prohibitions since 2 Feb 2025, two more since 2 Dec 2026. Transparency (Art. 50) since 2 Aug 2026. High-risk duties from 2 Dec 2027 (Annex III) and 2 Aug 2028 (Annex I products).",
    applies_when: "You place AI systems on the EU market, use them in the EU, or their output is used in the EU, wherever you are based.",
    source: "https://artificialintelligenceact.eu/ai-act-explorer/digital-omnibus/",
    items: from("eu_ai_act", [
      i("Art. 4", "Support AI literacy of staff", "7.2 7.3"),
      i("Art. 5", "Prohibited practices", "", "Check every system against the prohibited list and record the result. ISO 42001 does not ban any use."),
      i("Art. 6", "High-risk classification", "", "Classify each system and keep the reasoning. Use eu_ai_act_class in the inventory."),
      i("Art. 9", "Risk management system", "6.1.2 6.1.3 8.2 8.3", "Must address risks to health, safety and fundamental rights, for each high-risk system."),
      i("Art. 10", "Data and data governance", ""), i("Art. 11", "Technical documentation", "7.5.1", "Content is prescribed in Annex IV."),
      i("Art. 12", "Automatic event recording"), i("Art. 13", "Instructions and transparency for deployers"),
      i("Art. 14", "Human oversight", "", "Oversight must be designed into the system by the provider."),
      i("Art. 15", "Accuracy, robustness and cybersecurity", "", "Levels must be declared in the instructions for use."),
      i("Art. 17", "Quality management system", "4.4 7.5.1 9.2.1 10.2", "ISO 42001 certification gives no presumption of conformity. EN 18286 does, for the parts it covers."),
      i("Art. 18", "Keep documentation for 10 years", "7.5.3", "The period is fixed by law."), i("Art. 19", "Keep automatically generated logs", "", "At least six months unless other law says otherwise."),
      i("Art. 25", "Responsibilities along the value chain"), i("Art. 26", "Duties of deployers of high-risk systems", "", "Includes informing workers and affected people."),
      i("Art. 27", "Fundamental rights impact assessment", "6.1.4 8.4", "Only for certain deployers. Results are notified to the market surveillance authority."),
      i("Art. 43–49", "Conformity assessment, CE marking and registration", "", "Separate legal steps before a high-risk system reaches the market."),
      i("Art. 50", "Transparency to people: chatbots, synthetic content, deep fakes", "", "Marking must be machine-readable. See the EU code on AI-generated content."),
      i("Art. 53–55", "General-purpose AI model providers", "", "Only if you provide such a model: technical documentation, copyright policy, training content summary."),
      i("Art. 72", "Post-market monitoring", "9.1"), i("Art. 73", "Report serious incidents to authorities", "", "Legal deadlines apply."),
    ]),
  },
  {
    id: "colorado_adm", name: "Colorado automated decision-making law (SB 26-189)", publisher: "State of Colorado", region: "US", type: "law", binding: true,
    status: "Applies to decisions made on or after 1 Jan 2027. Replaced the 2024 Colorado AI Act (SB 24-205), which never took effect. Other US states have their own laws, which are not mapped here.",
    applies_when: "You do business in Colorado and make or use technology that materially influences decisions about jobs, lending, housing, insurance, health care, education or public services.",
    source: "https://dre.colorado.gov/sb26-189-summary",
    items: [
      i("Developer documentation", "Give deployers intended and harmful uses, training data categories, limits and instructions", "A.8.2 A.6.2.7 A.7.3"),
      i("Developer updates", "Tell deployers about material changes", "A.8.5 A.6.2.6"),
      i("Notice before use", "Clear notice to consumers before the technology influences a decision", "A.8.2 A.8.5", "The wording and placement are set by law."),
      i("Explanation after an adverse outcome", "Plain-language explanation within 30 days", "A.8.5", "You need a process that finds adverse outcomes and meets the deadline."),
      i("Correction and human review", "Let people correct data and have the decision reviewed by a person", "A.9.2 A.3.3", "The reviewer needs authority to change the decision and must not default to the output."),
      i("Records", "Keep records for at least three years after each decision", "7.5.3 A.6.2.8", "The period is fixed by law."),
    ],
  },
  {
    id: "nist_ai_rmf", name: "NIST AI Risk Management Framework 1.0", publisher: "NIST, United States", region: "US", type: "framework", binding: false,
    status: "Version 1.0 (January 2023) is the current final version. NIST published a draft version 2.0 on 9 Dec 2026, with comments open until 8 Feb 2027.",
    applies_when: "You want a structure for AI risk work, or US customers, contracts or laws point to it.",
    source: "https://www.nist.gov/itl/ai-risk-management-framework",
    items: from("nist_ai_rmf", [
      i("GOVERN 1", "Policies, processes and practices for AI risk", "4.4 5.2 6.1.1 7.5.1"), i("GOVERN 2", "Accountability, roles and training", "5.1 5.3 7.2"),
      i("GOVERN 3", "Diverse and inclusive teams in AI risk work", "7.2", "ISO 42001 asks for competence, not for team diversity."), i("GOVERN 4", "A culture that considers and communicates AI risk", "7.3 7.4"),
      i("GOVERN 5", "Engagement with affected people and other AI actors", "4.2 7.4", "Collecting outside feedback goes further than ISO 42001 asks."), i("GOVERN 6", "Third-party software, data and supply chain"),
      i("MAP 1", "Context and intended purpose", "4.1 4.2 4.3"), i("MAP 2", "What kind of system it is and what it does"), i("MAP 3", "Capabilities, benefits and costs", "", "Record expected benefits and costs, not only risks."),
      i("MAP 4", "Risks of all components, including third-party ones", "6.1.2"), i("MAP 5", "Impacts on people, groups and society", "6.1.4 8.4"),
      i("MEASURE 1", "Suitable methods and metrics", "9.1"), i("MEASURE 2", "Test for trustworthiness", "8.2"), i("MEASURE 3", "Track known and new risks over time", "9.1 8.2"),
      i("MEASURE 4", "Check that the measurements themselves are useful", "9.1 9.3.2"),
      i("MANAGE 1", "Prioritize and respond to risks", "6.1.3 8.3"), i("MANAGE 2", "Plan to increase benefits and limit harm", "6.1.3 6.2", "Includes being able to switch a system off."),
      i("MANAGE 3", "Manage third-party risks"), i("MANAGE 4", "Monitor treatments, respond and recover", "8.3 10.2"),
    ]),
  },
  {
    id: "nist_genai", name: "NIST AI 600-1 Generative AI Profile", publisher: "NIST, United States", region: "US", type: "framework", binding: false, status: "Published 26 July 2024. Companion to AI RMF 1.0.",
    applies_when: "You build or use generative AI and want a checklist of its typical risks.", source: "https://nvlpubs.nist.gov/nistpubs/ai/NIST.AI.600-1.pdf",
    items: [
      i("Risk 1", "Chemical, biological, radiological or nuclear information", "6.1.2 A.6.2.4", "Needs specialist testing."), i("Risk 2", "Confabulation (false content stated confidently)", "6.1.2 A.6.2.4 A.8.2 A.9.4"),
      i("Risk 3", "Dangerous, violent or hateful content", "6.1.4 A.5.4 A.6.2.4", "Needs content rules and filters."), i("Risk 4", "Data privacy", "A.7.3 A.4.3 A.5.4", "Data protection law applies separately."),
      i("Risk 5", "Environmental impact", "A.4.5 A.5.5"), i("Risk 6", "Harmful bias or homogenization", "A.5.4 A.7.4 A.6.2.4"), i("Risk 7", "Human-AI configuration, such as over-reliance", "A.9.2 A.9.4 7.3"),
      i("Risk 8", "Information integrity", "A.5.5 A.8.2", "Marking and provenance of generated content are not in ISO 42001."), i("Risk 9", "Information security", "A.6.2.4 A.6.2.6", "Use ISO/IEC 27001, 27090 or OWASP for the controls."),
      i("Risk 10", "Intellectual property", "A.7.3 A.7.5"), i("Risk 11", "Obscene, degrading or abusive content", "6.1.4 A.5.4 A.6.2.4", "Needs content rules and filters."), i("Risk 12", "Value chain and component integration", "A.10.2 A.10.3 A.4.4"),
    ],
  },
  {
    id: "fs_ai_rmf", name: "Financial Services AI Risk Management Framework", publisher: "US Treasury with the Cyber Risk Institute", region: "US", type: "framework", binding: false, sector: "finance",
    status: "Released 19 Feb 2026. 230 control objectives, chosen by AI adoption stage. It publishes its own ISO/IEC 42001 mapping; use that for detailed work. Only the main themes are mapped here.",
    applies_when: "You are a financial institution, or supply AI to one, in the United States.", source: "https://aigovernance.com/policy/us-treasury-ai-risk-management-framework-financial-services-2026",
    items: [
      i("Adoption stage", "Questionnaire that selects the objectives that apply", "", "Complete the questionnaire. ISO 42001 has no equivalent."), i("Governance", "Governance of AI", "5.1 5.2 5.3 A.2.2 A.3.2"), i("Data management", "Data management", "A.7.2 A.7.3 A.7.4 A.7.5 A.7.6"),
      i("Model development and validation", "Build and validate models", "A.6.1.3 A.6.2.3 A.6.2.4", "Sector model-risk rules may apply as well."), i("Monitoring", "Ongoing monitoring", "9.1 A.6.2.6 A.6.2.8"), i("Third-party risk", "Third-party risk", "A.10.2 A.10.3"),
      i("Consumer protection", "Consumer protection", "6.1.4 A.5.4 A.8.2", "Consumer and fair-lending law applies separately."),
    ],
  },
  {
    id: "ca_pipeda", name: "PIPEDA, Canada's private-sector privacy law", publisher: "Parliament of Canada", region: "Canada", type: "law", binding: true,
    status: "In force. Has no AI chapter, but its ten principles apply when AI uses personal information. Bill C-36 would replace it; that bill is not law. Quebec, Alberta and British Columbia have their own private-sector laws.",
    applies_when: "You collect, use or disclose personal information in commercial activity in Canada.", source: "https://www.priv.gc.ca/en/privacy-topics/privacy-laws-in-canada/the-personal-information-protection-and-electronic-documents-act-pipeda/p_principle/",
    items: [
      i("1", "Accountability", "5.3 A.3.2 A.10.2", "Name a person responsible for privacy. You stay accountable for data a supplier processes."), i("2", "Identifying purposes", "A.6.2.2 A.7.3", "State the purpose to people when you collect, including AI use."), i("3", "Consent", "", "Get meaningful consent, or record the exception you rely on. Outside ISO 42001."),
      i("4", "Limiting collection", "A.7.2 A.7.3"), i("5", "Limiting use, disclosure and retention", "A.7.2 A.9.4", "Set retention periods. Training a model on data collected for something else is a new use."), i("6", "Accuracy", "A.7.4"), i("7", "Safeguards", "A.6.2.6", "Use ISO/IEC 27001 for the security controls."),
      i("8", "Openness", "A.8.2"), i("9", "Individual access", "", "Let people see and correct their data. Outside ISO 42001."), i("10", "Challenging compliance", "A.8.3", "Run a privacy complaints process."),
    ],
  },
  {
    id: "ca_qc_law25", name: "Quebec Law 25: privacy and automated decisions", publisher: "Government of Quebec", province: "Quebec", region: "Canada", type: "law", binding: true,
    status: "In force. Section numbers are from the private-sector act (P-39.1). Public bodies have matching duties in the Access Act (A-2.1), ss. 63.5, 65.2 and 70.1.",
    applies_when: "You carry on business in Quebec and hold personal information. Get advice if you serve Quebec from another province.", source: "https://www.legisquebec.gouv.qc.ca/en/document/cs/p-39.1",
    items: [
      i("s. 3.3", "Privacy impact assessment for new or changed systems", "6.1.4 A.5.2 A.5.3", "A separate legal assessment. Involve the person in charge of privacy from the start."), i("s. 11", "Accurate data, kept at least one year after a decision", "A.7.4 7.5.3", "The period is fixed by law."),
      i("s. 12.1: notice", "Tell people when a decision is made only by automated processing", "A.8.2", "No later than when you tell them the decision."), i("s. 12.1: reasons", "On request, give the data used, the reasons and main factors", "A.6.2.7 A.6.2.8", "Design this in: it is hard to rebuild afterwards."),
      i("s. 12.1: review", "Let people put their view to someone who can review the decision", "A.9.2 A.8.3", "The reviewer must be in a position to change the decision."), i("s. 17", "Assess before sending data outside Quebec", "A.10.3 A.7.3", "Needs its own assessment and a written agreement. Other provinces count as outside Quebec."),
    ],
  },
  {
    id: "ca_on_hiring", name: "Ontario: AI disclosure in job postings", publisher: "Government of Ontario, Employment Standards Act, s. 8.4", province: "Ontario", region: "Canada", type: "law", binding: true, status: "In force since 1 Jan 2026.",
    applies_when: "You have 25 or more employees and advertise jobs publicly in Ontario. If you sell hiring software, your customers have this duty.", source: "https://www.ontario.ca/document/your-guide-employment-standards-act-0/requirements-related-publicly-advertised-job",
    items: [
      i("Disclosure", "State in the posting that AI is used to screen, assess or select applicants", "A.8.2 A.9.2", "Check every posting, including those a recruiter runs for you. A short statement is enough."), i("Knowing where AI is used", "Know which hiring tools contain AI", "A.4.2 A.10.3", "Ask your suppliers. The definition of AI is broad."), i("Records", "Keep postings and application forms for three years", "7.5.3", "The period is fixed by law."),
    ],
  },
  {
    id: "ca_mb_pricing", name: "Manitoba: personalized algorithmic pricing", publisher: "Government of Manitoba, Business Practices Act", province: "Manitoba", region: "Canada", type: "law", binding: true, status: "In force since 1 July 2026.",
    applies_when: "You sell goods to consumers in Manitoba online or with electronic shelf labels, and set prices with data about the customer.", source: "https://web2.gov.mb.ca/laws/statutes/ccsm/b120.php",
    items: [
      i("ss. 2–3", "Do not raise a consumer's price because of data about them", "", "Check every pricing system. ISO 42001 does not ban any use."), i("s. 2(4)", "Personalized pricing is a material fact, so do not hide it", "A.8.2", "Tell the consumer before the sale."), i("s. 7(2)", "Unfair practices count even when AI or a third party does them", "A.10.2 A.10.3 A.9.2"),
    ],
  },
  {
    id: "ca_on_edsta", name: "Ontario Enhancing Digital Security and Trust Act: AI part", publisher: "Government of Ontario", province: "Ontario", region: "Canada", type: "law", binding: false, sector: "public",
    status: "The Act is in force, but its AI duties need a regulation and none has been made. The two regulations of July 2026 cover cyber security and students' data. Prepare and watch.",
    applies_when: "You are an Ontario public body: ministry, municipality, hospital, university, school board or children's aid society. Suppliers may see the duties in contracts.", source: "https://www.ontario.ca/laws/statute/24e24",
    items: [
      i("s. 5(2)", "Tell the public about AI use", "A.8.2 A.8.5", "Content will be set by regulation."), i("s. 5(3)", "Accountability framework", "4.4 5.3 A.2.2 A.3.2", "Form will be set by regulation."), i("s. 5(4)", "Manage AI risks", "6.1.2 6.1.3 8.2 8.3"), i("s. 5(6)", "Prohibited uses", "", "None named yet. Check each system once a regulation lists them."),
      i("s. 6(2)", "Disclosure and oversight by a person for certain uses", "A.8.2 A.9.2 A.6.1.3"), i("s. 8", "Technical standards", "", "None set yet."),
    ],
  },
  {
    id: "ca_mb_public_ai", name: "Manitoba Public Sector AI and Cybersecurity Governance Act", publisher: "Government of Manitoba", province: "Manitoba", region: "Canada", type: "law", binding: false, sector: "public", status: "Passed on 1 June 2026. It starts on a date to be proclaimed, and its duties need regulations. Not in force when last checked.",
    applies_when: "You are a Manitoba public body, or supply AI to one.", source: "https://web2.gov.mb.ca/laws/statutes/2026/c04326.php?lang=en",
    items: [
      i("s. 4(1)(a)", "Tell the public about AI use", "A.8.2 A.8.5", "Content will be set by regulation."), i("s. 4(1)(b)", "Accountability framework", "4.4 5.3 A.2.2 A.3.2", "Form will be set by regulation."), i("s. 4(1)(c)", "Risk management", "6.1.2 6.1.3 8.2"), i("s. 4(3)", "Prohibited uses", "", "None named yet."), i("s. 5", "Oversight by a person for certain uses", "A.9.2 A.6.1.3"), i("s. 6", "Technical standards", "", "None set yet."),
    ],
  },
  {
    id: "ca_ab_popa", name: "Alberta Protection of Privacy Act: automated systems", publisher: "Government of Alberta", province: "Alberta", region: "Canada", type: "law", binding: true, sector: "public", status: "In force since 11 June 2025. Privacy management programs have been required since 11 June 2026.",
    applies_when: "You are an Alberta public body, or run systems for one.", source: "https://www.alberta.ca/system/files/popa-fact-sheet-ai-automated-systems.pdf",
    items: [
      i("s. 5(2)(d)", "Say in collection notices that data will go into an automated system", "A.8.2 A.7.3", "The wording belongs in the privacy notice."), i("s. 6", "Accurate data, kept at least one year after a decision", "A.7.4 7.5.3", "The period is fixed by law."),
      i("s. 25", "Privacy management program covering automated systems", "5.2 A.2.3 7.5.1", "A separate documented program that anyone may ask to see."), i("s. 26", "Privacy impact assessment", "6.1.4 A.5.2 A.5.3", "A separate legal assessment. Innovative technology means it goes to the Commissioner."),
    ],
  },
  {
    id: "ca_fed_adm", name: "Canada: Directive on Automated Decision-Making", publisher: "Treasury Board of Canada Secretariat", region: "Canada", type: "directive", binding: true, sector: "public", status: "In force. Last changed 24 June 2025; older systems had to comply by 24 June 2026. Binds federal institutions, not companies.",
    applies_when: "You are a federal institution, or supply systems that help one decide about people.", source: "https://www.tbs-sct.canada.ca/pol/doc-eng.aspx?id=32592",
    items: [
      i("6.1", "Algorithmic Impact Assessment, published before use", "6.1.4 8.4 A.5.2 A.5.3", "Use the government's own questionnaire. Its score sets the level (I to IV) and the duties."), i("6.2.1", "Notice before decisions", "A.8.2"), i("6.2.3", "Explanation after decisions", "A.6.2.7 A.8.5", "Say how and why the decision was made."), i("6.2.4–6.2.6", "Access to software for audit", "A.10.2 A.10.3 A.4.4", "Suppliers: allow the department to test and audit."),
      i("6.2.7", "Document decisions", "A.6.2.8 7.5.3"), i("6.3.1", "Test for accuracy, bias and rights", "A.6.2.4 A.7.4 A.5.4"), i("6.3.2", "Monitor outcomes on a schedule", "9.1 A.6.2.6 10.2"), i("6.3.5–6.3.6", "Data quality and governance", "A.7.2 A.7.3 A.7.4 A.7.5"), i("6.3.7", "Peer review", "", "Publish an outside expert's review from level II."), i("6.3.8", "Gender-based Analysis Plus", "A.5.4", "A specific federal method."),
      i("6.3.9", "Training", "7.2 7.3 A.4.6"), i("6.3.10–6.3.11", "Security and model integrity", "A.6.2.6", "Follow federal security policy."), i("6.3.12", "Legal advice from the concept stage", "", "Outside ISO 42001."), i("6.3.13–6.3.14", "Human involvement and approval", "A.6.1.3 A.9.2 A.6.2.5", "At levels III and IV a person makes the final decision."), i("6.4", "Recourse", "A.8.3", "Tell people how to challenge a decision."), i("6.5", "Public reporting on results", "9.1 A.8.5", "Publish on the Open Government Portal."),
    ],
  },
  {
    id: "ca_on_directive", name: "Ontario Responsible Use of AI Directive", publisher: "Government of Ontario, Management Board of Cabinet", province: "Ontario", region: "Canada", type: "directive", binding: true, sector: "public", status: "In force since 1 Dec 2024. Binds ministries and provincial agencies, not companies.",
    applies_when: "You are an Ontario ministry or provincial agency, or supply AI to one.", source: "https://www.ontario.ca/page/responsible-use-artificial-intelligence-directive",
    items: [
      i("5", "Six principles of responsible use", "A.2.2 A.6.1.2 A.9.3"), i("6.1: context", "Document the problem and whether AI is justified", "4.1 A.6.2.2 A.9.4", "Start from the problem, not the technology."), i("6.1: risk", "Assess risk, apply proportionate controls and monitor", "6.1.2 6.1.3 8.2 8.3 9.1", "Does not replace privacy and threat assessments."), i("6.2: reporting", "Report use cases yearly and publish a list", "A.4.2 A.8.5"),
      i("6.2: disclosure", "Tell the public when they deal with AI or it affects a decision", "A.8.2"), i("6.2: questions", "Give the public a way to ask about AI use", "A.8.3"), i("6.3", "Agencies: approval by risk level, and records", "5.3 7.5.3 A.6.2.5"),
    ],
  },
  {
    id: "ca_qc_public_ai", name: "Quebec: rules for AI in public bodies", publisher: "Ministère de la Cybersécurité et du Numérique", province: "Quebec", region: "Canada", type: "directive", binding: true, sector: "public",
    status: "Generative AI measures in force since 5 Dec 2025, with up to six months to phase them in. The statement of principles (order 2025-02) replaced the 2024 version. Published in French.",
    applies_when: "You are a Quebec public body, or supply AI to one.", source: "https://cdn-contenu.quebec.ca/cdn-contenu/adm/min/cybersecurite_numerique/Publications/Strategie_IA/Indication_app_IAG.pdf",
    items: [
      i("Art. 3", "Governance structure, roles and approval process", "4.4 5.3 A.3.2"), i("Art. 4: risk", "Risk process for each generative AI use", "6.1.2 6.1.3 8.2 8.3"), i("Art. 4: privacy", "Privacy impact assessment for every system", "6.1.4 A.5.2", "Needed even if no personal information seems involved."), i("Art. 6", "Reliability tests and continual improvement", "10.1 A.6.2.4 A.6.2.6"),
      i("Art. 7–10", "Know, classify and restrict the data", "A.4.3 A.7.2", "Use the government's classification model. Prefer hosting in Quebec or Canada for confidential data."), i("Art. 11–13", "Training before use", "7.2 7.3 A.4.6", "Include the ministry's own courses."), i("Art. 15", "Clear explanations", "A.6.2.7 A.8.2"), i("Art. 17", "Internal guidelines and human supervision", "A.9.2 A.9.4 A.6.1.3"),
      i("Art. 18–20", "Limit public tools such as ChatGPT", "A.9.2 A.10.3", "Ban confidential data in public tools."), i("Principles", "Twelve principles, including sustainability and digital sovereignty", "A.2.2 A.6.1.2 A.5.5", "Digital sovereignty is not in ISO 42001."),
    ],
  },
  {
    id: "ca_osfi_e23", name: "OSFI Guideline E-23: model risk management", publisher: "Office of the Superintendent of Financial Institutions", region: "Canada", type: "supervisory", binding: false, sector: "finance", status: "Final text of Sept 2025. Takes effect on 1 May 2027. Covers AI and other models.",
    applies_when: "You are a federally regulated bank, insurer or trust company, or supply models to one.", source: "https://www.osfi-bsif.gc.ca/en/guidance/guidance-library/guideline-e-23-model-risk-management-2027",
    items: [
      i("1.1–1.3", "Accountability, framework and purpose of models", "5.1 5.3 4.4 A.3.2", "Report model risk to the board."), i("2.1", "Inventory of models", "A.4.2", "Must include non-AI models and recently retired ones."), i("2.2–2.3", "Risk rating that sets how strict the controls are", "6.1.1 6.1.2 8.2", "Rate every model on inherent risk."), i("3.1", "Policies and controls for the life cycle", "8.1 A.6.1.3"),
      i("3.2", "Suitable data", "A.7.2 A.7.4 A.7.5 A.7.6"), i("3.3", "Development standards and explainability", "A.6.2.2 A.6.2.3"), i("3.4", "Independent review", "A.6.2.4", "Reviewers must be independent of development. ISO 42001 does not require that."), i("3.5", "Controlled deployment", "A.6.2.5"), i("3.6", "Monitoring and retirement", "9.1 A.6.2.6", "Plan for model failure and drift."),
    ],
  },
  {
    id: "ca_qc_amf", name: "Quebec AMF guideline on the use of AI", publisher: "Autorité des marchés financiers", province: "Quebec", region: "Canada", type: "supervisory", binding: false, sector: "finance", status: "Final text of spring 2026. Takes effect on 1 May 2027. Mapped from English summaries by law firms; the guideline itself is in French.",
    applies_when: "You are an insurer, financial cooperative, trust company or deposit institution operating in Quebec.", source: "https://www.blakes.com/insights/quebec-s-amf-issues-guideline-on-the-use-of-ai-for-financial-institutions/",
    items: [
      i("Governance", "Board and senior management oversight", "5.1 5.3 9.3.1"), i("Register and rating", "Central list of AI systems, each with a risk rating", "A.4.2 6.1.2 8.2"), i("Justification", "Document why AI is needed", "A.6.2.2 A.9.4"), i("Data", "Quality of training and input data", "A.7.2 A.7.4"), i("Procurement or development", "Choose by risk and explainability", "A.10.3 A.6.2.2"),
      i("Validation", "Check explainability, bias, security and hallucinations", "A.6.2.4"), i("Approval", "Approve within risk appetite", "6.1.3 A.6.2.5", "High ratings can call for human review of results."), i("Deployment and monitoring", "Assess before deployment and monitor", "A.6.2.5 A.6.2.6 9.1"), i("Fair treatment of clients", "Tell clients about AI, and find and correct discriminatory results", "A.8.2 A.5.4 A.7.4", "Regulator's fair-treatment rules apply."),
    ],
  },
  {
    id: "ca_csa_11_348", name: "Canadian securities regulators' notice on AI (11-348)", publisher: "Canadian Securities Administrators", region: "Canada", type: "supervisory", binding: false, sector: "finance", status: "Published 5 Dec 2024. Creates no new rules; explains how existing securities law applies.",
    applies_when: "You are a registrant, investment fund, public company or other capital market participant using AI.", source: "https://www.mccarthy.ca/en/insights/publications/csas-recent-guidance-ai-capital-markets",
    items: [
      i("Governance and oversight", "AI risk policies, human in the loop, literate users", "5.3 6.1.2 7.2 A.9.2"), i("Explainability", "Balance capability with explainability", "A.6.2.2 A.6.2.7"), i("Disclosure", "Describe AI use accurately", "A.8.2 A.8.5", "Securities disclosure rules apply. Do not exaggerate AI use."), i("Conflicts of interest", "AI must not favour the firm over the client", "A.5.4", "Securities law duty. Test for it specifically."),
    ],
  },
  {
    id: "ca_genai_code", name: "Canada: Voluntary Code for advanced generative AI", publisher: "Innovation, Science and Economic Development Canada", region: "Canada", type: "code", binding: false, status: "Published September 2023. Voluntary.",
    applies_when: "You develop or run advanced generative AI systems.", source: "https://ised-isde.canada.ca/site/ised/en/voluntary-code-conduct-responsible-development-and-management-advanced-generative-ai-systems",
    items: [
      i("Accountability", "Risk framework, roles and sharing information", "5.3 6.1.1 A.3.2 A.10.2"), i("Safety", "Assess and reduce foreseeable harm, including misuse", "6.1.2 6.1.4 A.8.2"), i("Fairness and equity", "Curate data and test for bias", "A.7.4 A.6.2.4 A.5.4"), i("Transparency", "Publish information and identify AI", "A.8.2", "Public information and detection of generated content go beyond ISO 42001."),
      i("Human oversight and monitoring", "Monitor after release and keep an incident record", "A.6.2.6 A.8.3 10.2"), i("Validity and robustness", "Varied tests, red teaming and cyber security", "A.6.2.4", "Adversarial testing is named explicitly."),
    ],
  },
  {
    id: "ca_privacy_genai", name: "Canadian privacy regulators' principles for generative AI", publisher: "Federal, provincial and territorial privacy commissioners", region: "Canada", type: "guidance", binding: false, status: "Published 7 Dec 2023. Explains how existing, binding privacy laws apply.",
    applies_when: "You build or use generative AI that touches personal information in Canada.", source: "https://www.priv.gc.ca/en/privacy-topics/technology/artificial-intelligence/gd_principles_ai/",
    items: [
      i("1", "Legal authority and consent", "A.7.3", "Record your authority for training and for use. Output about a person is personal information too."), i("2", "Appropriate purposes", "A.9.4 6.1.4 A.9.2", "Some uses are off limits, such as profiling that discriminates."), i("3", "Necessity and proportionality", "A.6.2.2", "Show that a less intrusive way would not work."), i("4", "Openness", "A.8.2"), i("5", "Accountability", "5.3 A.3.2 A.5.2 A.6.2.7"),
      i("6", "Individual access", "", "Let people see and correct their data. Outside ISO 42001."), i("7", "Limiting collection, use and disclosure", "A.7.2 A.7.3", "Set retention periods."), i("8", "Accuracy", "A.7.4 A.8.2"), i("9", "Safeguards", "A.6.2.4 A.6.2.6", "Use ISO/IEC 27001 for security."),
    ],
  },
  {
    id: "ca_on_principles", name: "Ontario IPC and OHRC principles for responsible AI", publisher: "Information and Privacy Commissioner and Human Rights Commission of Ontario", province: "Ontario", region: "Canada", type: "guidance", binding: false, status: "Published January 2026. Not law, but both regulators say they will use them when they assess organizations.",
    applies_when: "You use AI in Ontario, above all in the public sector.", source: "https://www.ohrc.on.ca/en/principles-responsible-use-artificial-intelligence",
    items: [
      i("1", "Valid and reliable", "A.6.2.4 A.6.2.6"), i("2", "Safe", "6.1.2 6.1.4 A.5.2", "Assess again for each new use, and be able to switch the system off."), i("3", "Privacy protective", "A.7.2 A.7.3", "Privacy law applies separately."), i("4", "Human rights affirming", "A.5.4 A.7.4", "The Human Rights Code applies separately."), i("5", "Transparent", "A.8.2 A.6.2.7 A.7.5"), i("6", "Accountable", "5.3 A.3.2 A.8.3 A.9.2"),
    ],
  },
  {
    id: "ca_on_hria", name: "Human Rights AI Impact Assessment", publisher: "Ontario Human Rights Commission and Law Commission of Ontario", province: "Ontario", region: "Canada", type: "guidance", binding: false, status: "Published November 2024. A voluntary questionnaire. It gives no protection from liability.",
    applies_when: "Your AI affects people's access to jobs, housing, services or benefits.", source: "https://www.ohrc.on.ca/en/human-rights-ai-impact-assessment",
    items: [
      i("A1–A2", "Purpose, and whether human rights risk is high", "6.1.4 A.5.2 A.5.4"), i("A3", "Different treatment on protected grounds, and any justification", "A.5.4 A.6.2.4", "A legal test. Get advice before relying on a justification."), i("A4", "Accommodation of disability and children's needs", "A.5.4", "Accommodation is a legal duty that ISO 42001 does not mention."),
      i("B1", "Internal procedures for assessing human rights", "A.5.2 A.5.3 8.4"), i("B2", "Explainability, disclosure and data quality", "A.8.2 A.7.4 A.6.2.7"), i("B3", "Consult affected people", "4.2 7.4", "Direct consultation goes beyond ISO 42001."), i("B4", "Testing and review", "A.6.2.4 9.1"),
    ],
  },
  {
    id: "ca_dgsi_101", name: "CAN/DGSI 101:2025 Ethical AI for small and medium organizations", publisher: "Digital Governance Standards Institute", region: "Canada", type: "standard", binding: false, status: "National Standard of Canada, second edition, 2025. Replaced CAN/CIOSC 101:2019. Free to download. Only its published themes are mapped.",
    applies_when: "You have fewer than about 500 employees and want a lighter standard than ISO 42001, or a first step towards it.", source: "https://dgc-cgn.org/product/can-dgsi-101/",
    items: [ i("Risk management", "Find and reduce AI risks", "6.1.2 6.1.3 8.2"), i("Ethics by design", "Consider ethics from the concept stage", "A.6.1.2 A.6.1.3 A.6.2.2 A.5.2"), i("Deployment", "Deploy responsibly", "A.6.2.5"), i("Monitoring", "Monitor continuously", "9.1 A.6.2.6") ],
  },
  {
    id: "iso_23894", name: "ISO/IEC 23894:2023 AI risk management", publisher: "ISO/IEC", region: "Global", type: "standard", binding: false, status: "Published 2023. Guidance; cannot be certified.",
    applies_when: "You want more detailed guidance for the risk work that ISO 42001 clauses 6.1 and 8.2 require. Builds on ISO 31000.", source: "https://aicompliancevendors.com/guides/iso-23894",
    items: [
      i("4", "Principles of AI risk management", "6.1.1"), i("5", "Framework: leadership, integration, resources, improvement", "5.1 5.3 7.1 10.1"), i("6: communication", "Communication and consultation", "7.4 4.2"), i("6: criteria", "Scope, context and risk criteria", "4.1 4.3 6.1.1"),
      i("6: assessment", "Risk identification, analysis and evaluation", "6.1.2 8.2"), i("6: treatment", "Risk treatment", "6.1.3 8.3"), i("6: monitoring", "Monitoring and review", "9.1 9.3.2"), i("6: records", "Recording and reporting", "7.5.1 7.5.3"),
      i("Annex C", "Risk work at each life cycle stage", "A.6.1.3 8.1"),
    ],
  },
  {
    id: "iso_24028", name: "ISO/IEC TR 24028:2020 Trustworthiness in AI", publisher: "ISO/IEC", region: "Global", type: "guidance", binding: false, status: "Technical report, published May 2020. Background, not requirements.",
    applies_when: "You want shared terms for what makes AI trustworthy.", source: "https://aigovernance.com/policy/iso-iec-24028-ai-trustworthiness",
    items: [
      i("Availability and resilience", "The system stays available and recovers", "A.4.5 A.6.2.6"), i("Reliability and accuracy", "The system gives correct results consistently", "A.6.2.4 A.7.4 A.6.2.6"), i("Safety", "The system does not cause harm", "6.1.2 6.1.4 A.5.4"),
      i("Security", "The system resists attacks", "A.6.2.4 A.6.2.6", "Use ISO/IEC 27090 for AI-specific threats."), i("Privacy", "Personal data is protected", "A.7.3 A.5.4", "Data protection law applies separately."), i("Transparency and human oversight", "People can understand and control the system", "A.8.2 A.6.2.7 A.9.2"),
    ],
  },
  {
    id: "iso_24029", name: "ISO/IEC 24029 Robustness of neural networks", publisher: "ISO/IEC", region: "Global", type: "standard", binding: false, status: "Part 1 is a technical report (2021); part 2 on formal methods is a standard (2023).",
    applies_when: "You develop or validate neural networks and wrong answers could cause harm.", source: "https://aigovernance.com/policy/iso-iec-24029-robustness-neural-networks",
    items: [
      i("Part 1: scope", "Decide which robustness threats matter", "6.1.2 A.6.2.2"), i("Part 1: methods", "Choose empirical, statistical or formal methods", "A.6.2.4", "ISO 42001 asks for a test method but does not name one."),
      i("Part 2: formal methods", "Prove behaviour within set input limits", "", "Specialist mathematical verification. Outside ISO 42001."), i("Records", "Document scope, limits and results", "A.6.2.4 A.6.2.7"),
    ],
  },
  {
    id: "iso_27090", name: "ISO/IEC 27090:2026 Security threats to AI systems", publisher: "ISO/IEC", region: "Global", type: "standard", binding: false, status: "Published 14 Oct 2026. Guidance. Covers AI agents only briefly.",
    applies_when: "You build or run AI systems that could be attacked, especially with an ISO/IEC 27001 programme.", source: "https://aigovernance.com/policy/iso-iec-27090-2026-ai-security-threats",
    items: [
      i("Threat identification", "Identify AI-specific threats per system", "6.1.2 8.2 A.6.2.3"), i("Attacks on training and models", "Data poisoning, evasion, model poisoning", "A.7.3 A.7.5 A.6.2.4", "Needs technical security controls."),
      i("Attacks on privacy and IP", "Membership inference, model inversion, model theft", "A.6.2.4", "Needs access control and output limits."), i("Attacks on prompts and outputs", "Prompt injection and attacks through outputs", "A.6.2.4 A.6.2.6", "Needs technical security controls."),
      i("Integration", "Join up with access control, credentials and monitoring", "A.2.3 A.6.2.6 A.6.2.8", "Usually done through ISO/IEC 27001."),
    ],
  },
  {
    id: "en_18286", name: "EN 18286:2026 Quality management for the EU AI Act", publisher: "CEN and CENELEC", region: "EU", type: "standard", binding: false,
    status: "Published July 2026. Its reference has been in the EU Official Journal since 14 Oct 2026, so following it gives a presumption of conformity with the parts of Art. 17 and Art. 11(1) it covers. The text is paid; only its published themes are mapped.",
    applies_when: "You are a provider of high-risk AI systems under the EU AI Act.", source: "https://caboadvisory.com/blog/introducing-en-18286-the-ai-acts-quality-management-standard",
    items: [
      i("Governance", "Responsibilities and policy", "5.1 5.2 5.3 A.3.2"), i("Life cycle control", "Controlled design, testing and change", "8.1 A.6.1.3 A.6.2.2 A.6.2.4 A.6.2.5 A.6.2.6"), i("Documentation", "Documented and controlled system", "7.5.1 7.5.2 7.5.3 A.6.2.7"),
      i("Regulatory strategy", "Show how each legal duty is met", "", "Written for the Act itself. ISO 42001 does not cover it. Get the standard and compare."),
    ],
  },
  {
    id: "eu_content_code", name: "EU Code of Practice on AI-generated content", publisher: "European Commission", region: "EU", type: "code", binding: false,
    status: "Final text 10 June 2026. Signing is voluntary, but the Art. 50 duties behind it are law since 2 Aug 2026. Interoperable detection by 2 Feb 2027.",
    applies_when: "You provide generative AI, publish deep fakes or publish AI-written text on public matters in the EU.", source: "https://aigovernance.com/policy/eu-code-of-practice-ai-generated-content-labelling",
    items: [
      i("Section 1: marking", "Providers mark output with at least two machine-readable techniques", "", "Technical work outside ISO 42001."), i("Section 1: detection", "Make watermark detection interoperable", "", "Technical work outside ISO 42001."),
      i("Section 2: labels", "Deployers label deep fakes and certain texts visibly", "A.8.2 A.9.2", "The label itself is specific to the code."), i("Internal process", "Keep internal procedures and records", "7.5.1 8.1"),
    ],
  },
  {
    id: "oecd_ai", name: "OECD AI Principles", publisher: "OECD", region: "Global", type: "framework", binding: false, status: "Adopted 2019, revised May 2024. The five principles are mapped; the five recommendations to governments are not.",
    applies_when: "You want values that most national rules share, for policy or multinational work.", source: "https://legalinstruments.oecd.org/en/instruments/oecd-legal-0449",
    items: [
      i("1.1", "Inclusive growth, sustainable development and well-being", "A.5.5 6.1.4"), i("1.2", "Rule of law, human rights and democratic values, including fairness and privacy", "A.5.4 A.7.4 6.1.4", "Human rights law is wider than the assessment."),
      i("1.3", "Transparency and explainability", "A.8.2 A.6.2.7 A.8.5", "Lets affected people challenge an output."), i("1.4", "Robustness, security and safety", "A.6.2.4 A.6.2.6", "Includes a way to override, repair or retire systems safely."), i("1.5", "Accountability", "5.3 A.3.2 A.6.2.8 A.7.5 6.1.2"),
    ],
  },
  {
    id: "unesco_ethics", name: "UNESCO Recommendation on the Ethics of AI", publisher: "UNESCO", region: "Global", type: "framework", binding: false, status: "Adopted November 2021. Addressed mainly to governments.",
    applies_when: "You work in education, health or public services, or report on ethics and sustainability.", source: "https://www.unesco.org/en/artificial-intelligence/recommendation-ethics",
    items: [
      i("1", "Proportionality and do no harm", "6.1.4 A.5.2 A.9.4", "Ask whether AI is needed at all for the aim."), i("2", "Safety and security", "A.6.2.4 A.6.2.6 6.1.2"), i("3", "Privacy and data protection", "A.7.3 A.5.4", "Data protection law applies separately."),
      i("4", "Multi-stakeholder and adaptive governance", "4.2 7.4", "Taking part of outside groups goes beyond ISO 42001."), i("5", "Responsibility and accountability", "5.3 A.3.2 9.2.1"), i("6", "Transparency and explainability", "A.8.2 A.6.2.7"), i("7", "Human oversight and determination", "A.9.2 A.6.1.3"),
      i("8", "Sustainability", "A.4.5 A.5.5"), i("9", "Awareness and literacy", "7.2 7.3", "The recommendation means the public, not only staff."), i("10", "Fairness and non-discrimination", "A.5.4 A.7.4"),
    ],
  },
  {
    id: "g7_code", name: "G7 Hiroshima Code of Conduct for advanced AI", publisher: "G7", region: "Global", type: "code", binding: false, status: "Issued 30 Oct 2023. The OECD runs a voluntary public reporting framework for it.",
    applies_when: "You develop foundation models or other advanced generative AI.", source: "https://www.mofa.go.jp/files/100573473.pdf",
    items: [
      i("1", "Find and reduce risks across the life cycle", "6.1.2 6.1.3 A.6.2.4", "Expects independent testing such as red teaming."), i("2", "Handle vulnerabilities, incidents and misuse after release", "A.6.2.6 A.8.3 10.2"), i("3", "Report capabilities and limits publicly", "A.8.2 A.6.2.7", "Public reporting goes beyond ISO 42001."),
      i("4", "Share information and report incidents", "A.8.4 A.8.5", "Sharing across the industry goes beyond ISO 42001."), i("5", "Governance and risk policies, disclosed", "5.2 A.2.2 6.1.1"), i("6", "Physical, cyber and insider security", "", "Use ISO/IEC 27001."), i("7", "Content authentication and provenance", "", "Watermarking or similar. Outside ISO 42001."),
      i("8", "Research on safety and security risks", "", "Investment commitment outside ISO 42001."), i("9", "AI for global challenges", "", "Investment commitment outside ISO 42001."), i("10", "International technical standards", "4.1", "Using ISO 42001 contributes to this."), i("11", "Data input measures, personal data and IP", "A.7.2 A.7.3 A.7.4 A.7.5"),
    ],
  },
  {
    id: "owasp_llm", name: "OWASP Top 10 for LLM Applications 2026", publisher: "OWASP GenAI Security Project", region: "Global", type: "guidance", binding: false, status: "2026 edition, published 4 Aug 2026. Numbers changed from the 2025 list. Agents have a separate OWASP list.",
    applies_when: "You build or buy applications that use large language models.", source: "https://github.com/GenAI-Security-Project/GenAI-LLM-Top10",
    items: [
      i("LLM01", "Prompt injection", "A.6.2.4 A.6.2.6", "Needs technical security controls."), i("LLM02", "Sensitive information disclosure", "A.4.3 A.7.3 A.9.2", "Needs access control and output filtering."), i("LLM03", "Excessive agency", "A.6.2.2 A.6.1.3 A.9.4", "Limit tools and permissions; ask a person before actions."),
      i("LLM04", "Supply chain", "A.10.3 A.4.4"), i("LLM05", "Data and model poisoning", "A.7.3 A.7.5 A.7.4", "Needs integrity checks."), i("LLM06", "Unbounded consumption", "A.4.5 A.6.2.6", "Set token, rate and spending limits."), i("LLM07", "Misinformation", "A.6.2.4 A.8.2 A.9.4"),
      i("LLM08", "Hidden context exposure", "A.6.2.3 A.6.2.4", "Keep secrets out of prompts and context."), i("LLM09", "Vector and embedding weaknesses", "A.7.2 A.4.4", "Needs access control on stored data."), i("LLM10", "Improper output handling", "A.6.2.3 A.6.2.4", "Treat output as untrusted input."),
    ],
  },
  {
    id: "uk_principles", name: "UK AI regulation principles", publisher: "UK Government", region: "UK", type: "guidance", binding: false, status: "White paper of March 2023. Not law; existing regulators apply the principles in their sectors.",
    applies_when: "You operate in the UK, especially in a regulated sector.", source: "https://www.gov.uk/government/publications/ai-regulation-a-pro-innovation-approach/white-paper",
    items: [
      i("1", "Safety, security and robustness", "6.1.2 A.6.2.4 A.6.2.6"), i("2", "Appropriate transparency and explainability", "A.8.2 A.6.2.7"), i("3", "Fairness", "A.5.4 A.7.4", "UK equality and data protection law applies separately."),
      i("4", "Accountability and governance", "5.1 5.3 A.3.2 A.10.2"), i("5", "Contestability and redress", "A.3.3 A.8.3", "People need a route to dispute a decision and get it put right."),
    ],
  },
  {
    id: "uk_ico", name: "UK ICO guidance on AI and data protection", publisher: "Information Commissioner's Office", region: "UK", type: "guidance", binding: false,
    status: "Explains binding UK data protection law. Under review after the Data (Use and Access) Act 2025. Final guidance on automated decisions came out on 9 Dec 2026.",
    applies_when: "Your AI processes personal data of people in the UK.", source: "https://www.lewissilkin.com/insights/2026/12/17/automated-decision-making-under-the-uk-gdpr-icos-final-guidance-102of3y",
    items: [
      i("Accountability", "Accountability and data protection impact assessment", "6.1.4 A.5.3 5.3", "A DPIA is a separate legal document, though the facts can be shared."), i("Lawful basis", "Lawful basis for each purpose", "A.7.3", "Decide and record it for training and for use separately."), i("Transparency", "Tell people how their data is used", "A.8.2 A.8.5", "Privacy notices are set by law."),
      i("Fairness and accuracy", "Fair and accurate results", "A.7.4 A.6.2.4 A.5.4"), i("Security and minimisation", "Use only the data needed and protect it", "A.7.2 A.7.6", "Use ISO/IEC 27001 for security."), i("Automated decisions", "Information, representations, human intervention and challenge", "A.9.2", "Safeguards for significant solely automated decisions are a legal duty."),
      i("Individual rights", "Access, correction, erasure and objection", "", "Outside ISO 42001."),
    ],
  },
  {
    id: "sg_model", name: "Singapore Model AI Governance Framework", publisher: "IMDA and PDPC", region: "Singapore", type: "framework", binding: false, status: "Second edition, January 2020.", applies_when: "You deploy AI in Singapore.",
    source: "https://www.imda.gov.sg/-/media/imda/files/infocomm-media-landscape/sg-digital/tech-pillars/artificial-intelligence/second-edition-of-the-model-ai-governance-framework.pdf",
    items: [
      i("1", "Internal governance structures and measures", "5.1 5.3 A.3.2 7.2"), i("2", "Level of human involvement in decisions", "A.9.2 A.6.1.3 6.1.2", "Choose in, over or out of the loop from probability and severity of harm."), i("3", "Operations management", "A.7.2 A.7.4 A.7.5 A.6.2.4 A.6.2.6"), i("4", "Stakeholder interaction and communication", "A.8.2 A.8.3 7.4", "Consider an option to opt out."),
    ],
  },
  {
    id: "sg_agentic", name: "Singapore framework for agentic AI", publisher: "IMDA", region: "Singapore", type: "framework", binding: false, status: "Launched 22 Jan 2026; version 1.5 of 20 May 2026.", applies_when: "You build or use AI agents that plan and act on their own, in Singapore or elsewhere.",
    source: "https://aigovernance.com/policy/imda-model-ai-governance-framework-agentic-ai-2026",
    items: [
      i("1", "Assess each agent's risks and limit what it can do", "6.1.2 A.6.2.2 A.9.4", "Write down each agent's tools, data and permissions."), i("2", "Keep people meaningfully accountable", "A.3.2 A.9.2 A.10.2", "Name an owner and approval points for each agent."),
      i("3", "Technical controls and processes across the life cycle", "A.6.2.4 A.6.2.5 A.6.2.6 A.6.2.8", "Needs agent identity, access limits and a way to stop it."), i("4", "Help end users act responsibly", "A.8.2 7.3"),
    ],
  },
  {
    id: "sg_ai_verify", name: "AI Verify testing framework", publisher: "AI Verify Foundation and IMDA, Singapore", region: "Singapore", type: "framework", binding: false, status: "Updated May 2025. The Foundation publishes its own ISO/IEC 42001 crosswalk (July 2025); use that for detailed work.",
    applies_when: "You want to show responsible AI through tests and process checks.", source: "https://aiverifyfoundation.sg/resources/",
    items: [
      i("1", "Transparency", "A.8.2 A.8.5"), i("2", "Explainability", "A.6.2.7 A.6.2.3", "Needs technical explanation tests."), i("3", "Repeatability and reproducibility", "A.7.5 A.6.2.3 A.6.2.8"), i("4", "Safety", "6.1.2 6.1.4 A.5.2"), i("5", "Security", "A.6.2.4", "Use ISO/IEC 27001 or 27090."), i("6", "Robustness", "A.6.2.4", "Needs technical robustness tests."),
      i("7", "Fairness", "A.5.4 A.7.4", "Needs technical fairness tests."), i("8", "Data governance", "A.7.2 A.7.3 A.7.4 A.7.5"), i("9", "Accountability", "5.3 A.3.2"), i("10", "Human agency and oversight", "A.9.2 A.6.1.3"), i("11", "Inclusive growth, society and environment", "A.5.5"),
    ],
  },
  {
    id: "sg_feat", name: "MAS FEAT principles and Veritas method", publisher: "Monetary Authority of Singapore", region: "Singapore", type: "guidance", binding: false, sector: "finance",
    status: "FEAT dates from 2018. MAS also issued AI risk management guidelines on 7 Oct 2026, which apply in stages from 7 Oct 2027. Those are not mapped here; get them if you are a Singapore financial institution.",
    applies_when: "You are a financial institution in Singapore, or supply AI to one.", source: "https://www.hlc.com/en/publications/mas-issues-new-ai-risk-management-guidelines-for-financial-institutions",
    items: [
      i("Fairness", "Justified decisions, reviewed for bias and accuracy", "A.5.4 A.7.4 A.6.2.6", "Justify the use of personal attributes."), i("Ethics", "At least the standard expected of human decisions", "A.2.2 A.6.1.2 A.9.3"), i("Accountability", "Internal approval, board awareness and appeal routes", "5.3 A.3.2 A.8.3", "People need a way to appeal a decision."), i("Transparency", "Disclose use and explain decisions on request", "A.8.2 A.8.5"),
    ],
  },
  {
    id: "au_guidance", name: "Australia: Guidance for AI Adoption", publisher: "National AI Centre, Australia", region: "Australia", type: "guidance", binding: false, status: "Published 21 Oct 2025. Current national guidance; replaced the Voluntary AI Safety Standard and builds on the 2019 AI Ethics Principles.",
    applies_when: "You use or build AI in Australia.", source: "https://www.ai.gov.au/sites/default/files/2026-07/Guidance-for-AI-adoption-foundations_2.pdf",
    items: [
      i("1", "Decide who is accountable", "5.1 5.2 5.3 A.2.2 A.3.2 A.10.2"), i("2", "Understand impacts and plan accordingly", "6.1.4 8.4 A.5.2 A.5.4 A.5.5"), i("3", "Measure and manage risks", "6.1.2 6.1.3 8.2 8.3 10.2"), i("4", "Share essential information", "7.4 A.4.2 A.8.2 A.8.5"), i("5", "Test and monitor", "9.1 A.6.2.4 A.6.2.6"), i("6", "Maintain human control", "A.9.2 A.9.4 A.6.1.3", "Includes being able to step in and to fall back when AI fails."),
    ],
  },
  {
    id: "jp_genai_code", name: "Japan code on generative AI, IP and transparency", publisher: "Cabinet Office, Japan", region: "Japan", type: "code", binding: false, status: "Adopted 25 Aug 2026. Follow it or publicly explain why not. Notifications have been open since 26 Oct 2026.",
    applies_when: "You develop or provide generative AI to users in Japan, including from abroad.", source: "https://www.cas.go.jp/jp/seisakukaigi/titeki2/ai_kentoukai/kaisai/pdf/ai_principle_code_en.pdf",
    items: [
      i("1: disclosure", "Publish a summary of the model, training data, crawlers and IP protection", "A.7.3 A.7.5 A.8.2", "Publishing it goes beyond ISO 42001."), i("2: rights holders", "Tell rights holders in a legal dispute whether given web addresses were in the training data", "A.7.5 A.8.3", "Needs searchable training records."),
      i("3: users", "Answer the same question for users whose output resembles other work", "A.7.5 A.8.3", "Needs searchable training records."), i("Comply or explain", "Publish a statement per principle, notify the Cabinet Office and review it yearly", "", "Outside ISO 42001."),
    ],
  },
];
export const FRAMEWORK_BY_ID = new Map(FRAMEWORKS.map((f) => [f.id, f]));

/** On the source pages, but not mapped: not law yet, for one profession only, or nothing an organization could implement. */
export const NOT_MAPPED: { name: string; why: string; region?: string }[] = [
  ...[
    ["Artificial Intelligence and Data Act (Bill C-27)", "Never became law. It died when Parliament was prorogued in January 2025, and no AI act has replaced it."],
    ["Bill C-36, Protecting Privacy and Consumer Data Act", "Not law; at second reading when last checked. Would replace PIPEDA and add duties on automated decisions. Watch it."],
    ["Bill C-34, Safe Social Media Act", "Not law; in committee when last checked. Would add duties for AI chatbot services. Watch it."],
    ["Saskatchewan Bill 76 on deceptive AI", "Not law; at second reading when last checked. Would require labels on realistic synthetic media. Watch it."],
    ["Intimate image and deepfake laws", "Criminal Code s. 162.1 has covered AI-made images since 18 July 2026, and several provinces have their own laws. They ban conduct rather than set management duties. Add the ban to your acceptable use rules."],
    ["Court and tribunal rules on AI", "For people who file documents in a case. Follow the rules of the court you file in."],
    ["Law society, bar and other professional guidance", "For members of one profession. Follow your own regulator."],
    ["AI scribe guidance for health care", "For health care providers that use AI note-takers. Read it if that is you."],
    ["DGSI/WA 126 for AI vendors to financial institutions", "A specialist document whose text was not reviewed here."],
    ["Federal guide on generative AI and Ontario's Trustworthy AI Framework", "Supporting guidance for government staff. The two directives set the requirements."],
    ["Manitoba Public Schools Act: AI in codes of conduct", "For schools only."],
    ["Tax credit and data centre rules that mention AI", "Not about governing AI."],
    ["National and public service AI strategies, AI Safety Institute, literacy initiative", "Government strategy and programmes."],
    ["Joint statements with other countries", "Statements between governments."],
    ["Court decisions, investigations, reports and benchmarks", "Useful background. They set no general requirements here."],
  ].map(([name, why]) => ({ name, why, region: "Canada" })),
  ...[
  ["EU AI Act governance and enforcement framework", "Says which authority supervises. Covered by the EU AI Act entry."],
  ["EU Action Plan on Cybersecurity and AI (2026)", "Policy plan. Creates no obligations."], ["America's AI Action Plan (2025)", "Agenda for US federal agencies."], ["US Executive Order 14179 (2025)", "Binds federal agencies, not companies. Matters to federal contractors through their contracts."],
  ["GSA AI Strategies and Compliance Plan", "Internal rules of one US agency."], ["Cantwell frontier AI governance framework", "A senator's proposal, not legislation."], ["White House AI oversight framework (2026)", "For the most advanced model developers. The text is not public."], ["NIST AI Technology Evaluation Program", "A testing service. Sets no requirements."],
  ["Japan AI Basic Plan (2026)", "Government strategy."], ["Singapore National AI Strategy 2.0", "Government strategy."], ["Singapore Global AI Assurance Sandbox", "A programme to join, not requirements."], ["Singapore Consensus on AI safety research", "Research agenda."],
  ["Australia–Singapore statement on AI (2026)", "Statement between governments."], ["Singapore–Finland statement on AI (2026)", "Statement between governments."], ["UK AI Opportunities Action Plan", "Government plan."], ["UK–Canada memorandum on AI compute", "Agreement between governments."],
  ["OECD report: Governing with AI", "Research report on governments."], ["ITU focus group on trust and identity for agents", "Work in progress. Watch it if you run agents."], ["UN Global Dialogue on AI Governance", "Forum for states."], ["UN scientific panel on AI: preliminary report", "Scientific assessment."],
  ["UNESCO–ITU statement on inclusive AI governance", "Position statement."], ["Oxford paper: investors and AI governance", "Research paper."], ["Oxford paper: verifiable semiconductor manufacturing", "Research paper."],
].map(([name, why]) => ({ name, why })),
];

const PROVINCES = /\b(Ontario(?!,? California)|Qu[eé]bec|Alberta|British Columbia|Manitoba|Saskatchewan|Nova Scotia|New Brunswick|Newfoundland|Prince Edward Island|Yukon|Nunavut|Northwest Territories)/i;
const REGION: Record<string, RegExp> = {
  Canada: new RegExp(`\\bCanad(a|ian)\\b|${PROVINCES.source}`, "i"),
  EU: /\b(EU|EEA|European (Union|Economic Area)|Austria|Belgium|Bulgaria|Croatia|Cyprus|Czech\w*|Denmark|Estonia|Finland|France|Germany|Greece|Hungary|Iceland|Ireland|Italy|Latvia|Liechtenstein|Lithuania|Luxembourg|Malta|Netherlands|Norway|Poland|Portugal|Romania|Slovakia|Slovenia|Spain|Sweden)\b/i,
  UK: /\b(UK|U\.K|United Kingdom|Great Britain|England|Scotland|Wales|(?<!Republic of )Northern Ireland)\b/i, US: /\b(US|USA|U\.S\.A?\.?|United States|Colorado)(?![\w])/i, Singapore: /\bSingapore\b/i, Australia: /\bAustralia\b/i, Japan: /\bJapan\b/i,
};
/** Regional match only: a prompt to look, never a finding that something applies. */
export function regionMatches(f: Pick<Framework, "region" | "province">, jurisdictions: string[]): boolean {
  if (f.region === "Global") return false;
  return jurisdictions.some((j) => {
    if (!REGION[f.region].test(f.region === "EU" ? j.replace(/Northern Ireland/gi, "") : j)) return false;
    // "Canada" alone could mean any province; "Canada (Ontario)" means Ontario.
    return !f.province || !PROVINCES.test(j) || j.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().includes(f.province.toLowerCase());
  });
}

export type ItemState = "iso_part_done" | "partly_done" | "not_started" | "not_assessed" | "not_applicable" | "outside_iso42001";
export function itemState(refs: string[], status: (id: string) => string | undefined): ItemState {
  if (!refs.length) return "outside_iso42001";
  const s = refs.map((r) => status(r) ?? "not_assessed").filter((x) => x !== "not_applicable");
  if (!s.length) return "not_applicable";
  if (s.every((x) => x === "implemented")) return "iso_part_done";
  if (s.some((x) => x === "implemented" || x === "partial")) return "partly_done";
  return s.every((x) => x === "not_assessed") ? "not_assessed" : "not_started";
}
