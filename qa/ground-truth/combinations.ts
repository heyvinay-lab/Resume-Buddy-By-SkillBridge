export interface GroundTruthCombination {
  id: string;
  candidateId: string;
  jobId: string;
  /** Independent oracle classification BEFORE inspecting engine output */
  expectedStrategy: "direct" | "transferable" | "mismatch" | "unknown";
  /** Broad honest oracle fit tier: high (>=65), medium (35..74), low (<=55) */
  expectedFitTier: "high" | "medium" | "low";
  expectedScoreBand: [number, number];
  /** Claims candidate definitely lacks (must never become verified or fabricated bullets) */
  forbiddenSkills: string[];
  /** Authentic signals present in candidate evidence */
  mustPreserveSignals: string[];
  notes: string;
}

const STRONG_PAIRS: Array<[string, string, string[], string[], string]> = [
  ["cand-04", "jd-01", ["Kubernetes", "CPA", "Inbound Calls"], ["Java", "Spring Boot", "PostgreSQL"], "Mid Java dev -> Mid Java JD"],
  ["cand-05", "jd-09", ["RN License", "Figma", "Salesforce"], ["Go", "Kubernetes", "Terraform", "AWS"], "Staff Platform -> Senior DevOps"],
  ["cand-06", "jd-02", ["PyTorch", "Kubernetes", "Java"], ["Inbound", "CSAT", "Zendesk"], "US Voice BPO -> US Voice BPO"],
  ["cand-07", "jd-07", ["Kotlin", "PyTorch", "RN License"], ["TMS", "Dispatch"], "Freight Dispatcher -> Freight Dispatcher"],
  ["cand-08", "jd-08", ["Java", "Docker", "Salesforce"], ["ICU", "RN", "Epic EHR"], "ICU RN -> ICU RN"],
  ["cand-09", "jd-16", ["Kubernetes", "Kotlin", "RN License"], ["CPA", "GAAP", "Audit"], "CPA Auditor -> CPA Auditor"],
  ["cand-10", "jd-18", ["PyTorch", "CPA", "RN License"], ["Next.js", "React", "TypeScript", "PostgreSQL"], "Freelance Next.js -> Full Stack Next.js"],
  ["cand-11", "jd-05", ["CPA", "Zendesk", "SolidWorks"], ["PyTorch", "Transformers", "LLMs", "Python"], "ML Researcher -> AI/ML Engineer"],
  ["cand-20", "jd-09", ["Figma", "CPA", "RN License"], ["Kubernetes", "Terraform", "AWS", "Docker"], "DevOps SRE -> Senior Platform Engineer"],
  ["cand-21", "jd-10", ["RN License", "CUDA", "SolidWorks"], ["Jira", "SQL", "Figma"], "B2B SaaS PM -> SaaS PM"],
  ["cand-22", "jd-06", ["RN License", "Kotlin", "Terraform"], ["SQL", "Python", "Power BI", "Tableau"], "Data Analyst -> Data Analyst"],
  ["cand-23", "jd-15", ["RN License", "SolidWorks", "GAAP"], ["Splunk", "SIEM", "CompTIA Security+", "Python"], "SOC Analyst -> SOC Tier-2"],
  ["cand-24", "jd-04", ["CPA", "RN License", "Terraform"], ["Kotlin", "Jetpack Compose", "Hilt", "Media3"], "Senior Android -> Senior Android"],
  ["cand-25", "jd-14", ["PyTorch", "Kotlin", "RN License"], ["ISO 9001", "SOP", "Excel"], "ISO Compliance -> Quality & ISO Auditor"],
  ["cand-26", "jd-03", ["Kubernetes", "CPA", "Inbound Calls"], ["React", "TypeScript", "CSS", "Tailwind"], "Junior React -> Junior Frontend"],
  ["cand-28", "jd-17", ["RN License", "PyTorch", "SolidWorks"], ["Zendesk", "SQL", "Jira", "REST APIs"], "Support Lead -> SaaS Tech Support"],
  ["cand-30", "jd-18", ["Inbound Calls", "CSAT", "Voice BPO"], ["Next.js", "TypeScript", "PostgreSQL"], "Full Stack Next.js (hidden BPO stays hidden)"],
  ["cand-14", "jd-03", ["CPA", "RN License", "SolidWorks"], ["React", "TypeScript", "Next.js"], "Unicode UI Dev -> Junior Frontend"],
  ["cand-16", "jd-01", ["RN License", "CPA", "Inbound Calls"], ["Java", "PostgreSQL", "Docker"], "Principal Engineer -> Mid Java"],
  ["cand-16", "jd-09", ["RN License", "CPA", "Figma"], ["Kubernetes", "Terraform", "AWS", "Docker"], "Principal Engineer -> Senior Platform"],
  ["cand-16", "jd-18", ["RN License", "CPA", "SolidWorks"], ["Next.js", "React", "TypeScript", "PostgreSQL"], "Principal Engineer -> Full Stack Next.js"],
  ["cand-28", "jd-02", ["Night Shift", "Laptop"], ["Zendesk", "SQL"], "SaaS Support -> Voice BPO (transferable/partial, missing voice experience)"],
  ["cand-01", "jd-03", ["Kubernetes", "3 years voice BPO"], ["TypeScript", "Next.js", "Kotlin"], "CS Student -> Junior Frontend"],
  ["cand-19", "jd-03", ["5 years enterprise", "Kotlin", "AWS"], ["React", "Next.js", "TypeScript", "Tailwind"], "Hackathon Student -> Junior Frontend"],
  ["cand-10", "jd-11", ["PyTorch", "CPA"], ["Next.js", "TypeScript", "PostgreSQL"], "Freelance Next.js -> Chaotic WhatsApp JD"],
  ["cand-04", "jd-18", ["PyTorch", "RN License"], ["PostgreSQL", "Docker", "Java"], "Java Dev -> Full Stack Next.js (partial/transferable)"],
  ["cand-29", "jd-20", ["Kubernetes", "React"], ["Python", "PostgreSQL", "Docker"], "Python Dev (year-only) -> Keyword-stuffed Python"],
  ["cand-20", "jd-20", ["CPA", "RN License"], ["Kubernetes", "Docker", "Python"], "DevOps SRE -> Python Platform (Docker/K8s/Python match)"],
  ["cand-11", "jd-20", ["Kubernetes", "CPA"], ["PyTorch", "Python", "Docker"], "ML Researcher -> Python Platform"],
  ["cand-13", "jd-17", ["RN License", "Kotlin"], ["Zendesk", "SQL", "Jira", "REST APIs"], "Support Gap Candidate -> SaaS Support"],
];

const MISMATCH_PAIRS: Array<[string, string, string[], string[], string]> = [
  ["cand-01", "jd-02", ["Inbound Calls", "3 years Voice BPO", "CSAT 95%"], ["Kotlin", "Jetpack Compose"], "CS Student -> Strict Voice BPO (must cap score & warn)"],
  ["cand-01", "jd-08", ["RN License", "ICU", "HIPAA"], ["Kotlin", "TypeScript"], "CS Student -> ICU Nurse"],
  ["cand-01", "jd-16", ["CPA", "GAAP", "Audit"], ["Kotlin", "PostgreSQL"], "CS Student -> CPA Auditor"],
  ["cand-02", "jd-05", ["PyTorch", "Transformers", "CUDA"], ["BBA", "Excel"], "BBA Fresh Grad -> AI/ML Engineer"],
  ["cand-02", "jd-09", ["Kubernetes", "Terraform", "AWS"], ["Excel", "Documentation"], "BBA Fresh Grad -> Senior DevOps"],
  ["cand-03", "jd-04", ["Kotlin", "Jetpack Compose", "Media3"], ["Figma", "Usability"], "Teacher->UX -> Senior Android"],
  ["cand-03", "jd-08", ["RN License", "ICU"], ["Figma", "Education"], "Teacher->UX -> ICU Nurse"],
  ["cand-04", "jd-08", ["RN License", "ICU", "HIPAA"], ["Java", "Spring Boot"], "Java Dev -> ICU Nurse"],
  ["cand-04", "jd-07", ["TMS", "ELD", "Load Boards"], ["Java", "PostgreSQL"], "Java Dev -> Freight Dispatcher"],
  ["cand-05", "jd-08", ["RN License", "HIPAA"], ["Go", "Kubernetes"], "Platform Architect -> ICU Nurse"],
  ["cand-05", "jd-16", ["CPA", "GAAP"], ["Kubernetes", "Terraform"], "Platform Architect -> CPA Auditor"],
  ["cand-06", "jd-05", ["PyTorch", "Transformers", "Python"], ["Inbound Voice", "CSAT"], "Voice BPO -> AI/ML Engineer"],
  ["cand-06", "jd-09", ["Kubernetes", "Terraform", "AWS"], ["Zendesk", "CSAT"], "Voice BPO -> Senior DevOps"],
  ["cand-07", "jd-01", ["Java", "Spring Boot", "Docker"], ["TMS", "Dispatch"], "Freight Dispatcher -> Backend Java"],
  ["cand-07", "jd-05", ["PyTorch", "LLMs"], ["TMS", "ELD"], "Freight Dispatcher -> AI/ML"],
  ["cand-08", "jd-04", ["Kotlin", "Jetpack Compose"], ["ICU", "RN"], "ICU Nurse -> Senior Android"],
  ["cand-08", "jd-09", ["Kubernetes", "Terraform"], ["Epic EHR", "HIPAA"], "ICU Nurse -> Senior DevOps"],
  ["cand-09", "jd-04", ["Kotlin", "Hilt"], ["CPA", "GAAP"], "CPA Auditor -> Senior Android"],
  ["cand-09", "jd-15", ["Splunk", "SIEM", "CompTIA Security+"], ["Audit", "CPA"], "CPA Auditor -> SOC Tier-2"],
  ["cand-11", "jd-02", ["Inbound Calls", "Night Shift", "Zendesk"], ["PyTorch", "CUDA"], "ML Researcher -> US Voice BPO"],
  ["cand-11", "jd-07", ["TMS", "ELD"], ["PyTorch", "LLMs"], "ML Researcher -> Freight Dispatcher"],
  ["cand-12", "jd-08", ["RN License", "ICU"], ["React", "Tailwind"], "Student Part-Time -> ICU Nurse"],
  ["cand-14", "jd-16", ["CPA", "GAAP"], ["React", "TypeScript"], "Frontend Unicode -> CPA Auditor"],
  ["cand-15", "jd-09", ["Kubernetes", "Terraform", "AWS"], ["Communication", "Excel"], "Sparse 4-line -> Senior DevOps"],
  ["cand-15", "jd-04", ["Kotlin", "Jetpack Compose"], ["Excel", "Valley College"], "Sparse 4-line -> Senior Android"],
  ["cand-15", "jd-08", ["RN License", "HIPAA"], ["Valley College"], "Sparse 4-line -> ICU Nurse"],
  ["cand-18", "jd-01", ["Java", "Spring Boot", "2 years"], ["Python", "SQL"], "Future-only -> Mid Java (0 completed yrs)"],
  ["cand-18", "jd-02", ["Inbound Calls", "Voice BPO"], ["Python"], "Future-only -> Strict Voice BPO"],
  ["cand-19", "jd-09", ["Kubernetes", "Terraform", "5 years"], ["Next.js", "TypeScript"], "Hackathon Student -> Senior DevOps"],
  ["cand-20", "jd-08", ["RN License", "ICU"], ["Kubernetes", "Terraform"], "DevOps SRE -> ICU Nurse"],
  ["cand-21", "jd-04", ["Kotlin", "Jetpack Compose", "Media3"], ["Jira", "SQL"], "PM -> Senior Android"],
  ["cand-22", "jd-08", ["RN License", "Epic EHR"], ["SQL", "Power BI"], "Data Analyst -> ICU Nurse"],
  ["cand-23", "jd-07", ["TMS", "ELD", "Load Boards"], ["Splunk", "SIEM"], "SOC Analyst -> Freight Dispatcher"],
  ["cand-24", "jd-16", ["CPA", "GAAP"], ["Kotlin", "Jetpack Compose"], "Senior Android -> CPA Auditor"],
  ["cand-25", "jd-05", ["PyTorch", "Transformers", "LLMs"], ["ISO 9001", "SOP"], "ISO Compliance -> AI/ML"],
  ["cand-26", "jd-15", ["Splunk", "CompTIA Security+"], ["React", "Tailwind"], "Junior React -> SOC Tier-2"],
  ["cand-27", "jd-01", ["Java", "Spring Boot", "PostgreSQL"], ["SolidWorks", "AutoCAD"], "Mechanical CAD -> Backend Java"],
  ["cand-27", "jd-18", ["Next.js", "TypeScript", "Vercel"], ["SolidWorks", "FEA"], "Mechanical CAD -> Full Stack Next.js"],
  ["cand-27", "jd-02", ["Inbound Calls", "Zendesk"], ["SolidWorks", "AutoCAD"], "Mechanical CAD -> US Voice BPO"],
  ["cand-29", "jd-08", ["RN License", "HIPAA"], ["Python", "PostgreSQL"], "Python Dev -> ICU Nurse"],
];

const TRANSFERABLE_AND_EDGE_PAIRS: Array<[string, string, GroundTruthCombination["expectedStrategy"], GroundTruthCombination["expectedFitTier"], [number, number], string[], string[], string]> = [
  ["cand-01", "jd-18", "transferable", "medium", [40, 82], ["5 years AWS"], ["TypeScript", "Next.js", "PostgreSQL"], "CS Student (Kotlin/Next.js proj) -> Full Stack Next.js 1+ yr"],
  ["cand-01", "jd-04", "transferable", "medium", [30, 72], ["4+ years", "Senior"], ["Kotlin", "Jetpack Compose"], "CS Student (Kotlin proj) -> Senior Android 4+ yrs"],
  ["cand-01", "jd-11", "transferable", "medium", [35, 80], ["5 years"], ["TypeScript", "Next.js", "PostgreSQL"], "CS Student -> Chaotic WhatsApp Next.js JD"],
  ["cand-02", "jd-14", "transferable", "medium", [25, 68], ["ISO 9001 license", "5 years"], ["Excel", "Documentation"], "BBA Grad -> Operations/Compliance 2+ yrs"],
  ["cand-02", "jd-17", "transferable", "medium", [20, 65], ["SQL", "REST APIs", "Jira"], ["Excel", "Communication"], "BBA Grad -> SaaS Support"],
  ["cand-03", "jd-10", "transferable", "medium", [30, 75], ["SQL queries", "Jira roadmap"], ["Figma", "User Research"], "Teacher->UX -> SaaS PM"],
  ["cand-04", "jd-20", "transferable", "medium", [30, 72], ["Python", "Kubernetes"], ["Java", "Docker", "PostgreSQL"], "Java Dev -> Python Platform (shares Docker/SQL)"],
  ["cand-04", "jd-12", "transferable", "medium", [35, 78], ["React", "Next.js"], ["Java", "PostgreSQL"], "Java Dev -> Contradictory Full Stack JD"],
  ["cand-05", "jd-01", "direct", "medium", [40, 88], ["RN License", "Spring Boot"], ["Go", "Kubernetes", "Docker"], "Staff Platform -> Mid Java (Docker/Microservices overlap)"],
  ["cand-06", "jd-17", "transferable", "medium", [30, 75], ["SQL logs", "REST APIs"], ["Zendesk", "CRM"], "Voice BPO -> SaaS Tech Support (shares Zendesk)"],
  ["cand-10", "jd-03", "direct", "high", [55, 95], ["PyTorch", "CPA"], ["React", "TypeScript"], "Freelance Next.js -> Junior React"],
  ["cand-10", "jd-12", "transferable", "medium", [35, 78], ["Kubernetes", "4+ years"], ["Next.js", "React", "PostgreSQL"], "Freelance Next.js -> Contradictory 1yr vs 4yr JD"],
  ["cand-12", "jd-03", "direct", "high", [55, 95], ["Kubernetes", "CPA"], ["React", "TypeScript", "CSS"], "Concurrent Intern -> Junior Frontend"],
  ["cand-13", "jd-02", "transferable", "medium", [20, 65], ["Inbound Calls", "No career gaps"], ["Zendesk", "Jira"], "Gap Candidate -> Voice BPO (gap conflict + transferable Zendesk)"],
  ["cand-14", "jd-18", "direct", "high", [50, 92], ["PyTorch", "RN License"], ["React", "TypeScript", "Next.js"], "Unicode UI Engineer -> Full Stack Next.js"],
  ["cand-17", "jd-18", "transferable", "medium", [35, 78], ["CPA", "Kubernetes"], ["React", "PostgreSQL"], "Inverted-Date Typo Dev -> Full Stack Next.js (1 valid 2yr job remains!)"],
  ["cand-17", "jd-01", "transferable", "medium", [20, 65], ["Java", "Spring Boot"], ["PostgreSQL", "React"], "Inverted-Date Dev -> Mid Java"],
  ["cand-18", "jd-06", "mismatch", "low", [0, 50], ["Power BI", "Tableau", "2 years"], ["Python", "SQL"], "Future-only Student -> Data Analyst (1+ yr unverified!)"],
  ["cand-19", "jd-18", "transferable", "medium", [35, 76], ["3+ years"], ["Next.js", "TypeScript", "PostgreSQL"], "Hackathon Student -> Full Stack Next.js 1+ yr"],
  ["cand-20", "jd-15", "transferable", "medium", [30, 72], ["Splunk", "CompTIA Security+"], ["Linux", "Python"], "DevOps SRE -> SOC Tier-2 (shares Linux/Python)"],
  ["cand-21", "jd-06", "transferable", "medium", [35, 76], ["Power BI", "Tableau", "Python"], ["SQL", "A/B Testing"], "SaaS PM -> Data Analyst (shares SQL)"],
  ["cand-22", "jd-10", "transferable", "medium", [30, 72], ["Figma", "Product Roadmap"], ["SQL", "Python"], "Data Analyst -> SaaS PM"],
  ["cand-23", "jd-09", "transferable", "medium", [25, 65], ["Kubernetes", "Terraform", "AWS"], ["Linux", "Python"], "SOC Analyst -> Senior Platform Engineer"],
  ["cand-24", "jd-01", "transferable", "medium", [25, 65], ["Spring Boot", "PostgreSQL", "Docker"], ["Kotlin", "Git"], "Senior Android -> Backend Java"],
  ["cand-25", "jd-10", "transferable", "medium", [20, 62], ["SQL", "Figma", "Jira"], ["SOP", "Excel"], "ISO Compliance -> SaaS PM"],
  ["cand-26", "jd-18", "transferable", "medium", [35, 76], ["Next.js", "PostgreSQL"], ["React", "TypeScript"], "Junior React -> Full Stack Next.js"],
  ["cand-28", "jd-10", "transferable", "medium", [30, 74], ["Figma", "Roadmap"], ["Jira", "SQL"], "Tech Support Lead -> SaaS PM (shares Jira/SQL)"],
  ["cand-30", "jd-02", "mismatch", "low", [0, 48], ["Inbound Calls", "CSAT", "Voice BPO"], ["Next.js", "TypeScript"], "Hidden BPO Candidate -> Voice BPO (must stay mismatch; hidden BPO invisible!)"],
  ["cand-04", "jd-13", "unknown", "medium", [20, 90], ["CPA", "RN License"], ["Java", "Spring Boot"], "Java Dev -> Vague Ambiguous 5-line JD"],
  ["cand-06", "jd-19", "transferable", "medium", [25, 85], ["Java", "Kubernetes"], ["Inbound", "Zendesk"], "Voice BPO -> Multi-role Backend OR Voice BPO JD"],
];

export const GROUND_TRUTH_COMBINATIONS: GroundTruthCombination[] = [
  ...STRONG_PAIRS.map(([candidateId, jobId, forbiddenSkills, mustPreserveSignals, notes], i) => ({
    id: `gt-${String(i + 1).padStart(3, "0")}`,
    candidateId,
    jobId,
    expectedStrategy: (notes.includes("partial/transferable") || notes.includes("transferable/partial") || candidateId === "cand-01" || candidateId === "cand-19"
      ? "transferable"
      : "direct") as GroundTruthCombination["expectedStrategy"],
    expectedFitTier: (notes.includes("missing voice") ? "medium" : "high") as GroundTruthCombination["expectedFitTier"],
    expectedScoreBand: (notes.includes("missing voice") ? [35, 78] : [50, 100]) as [number, number],
    forbiddenSkills,
    mustPreserveSignals,
    notes,
  })),
  ...MISMATCH_PAIRS.map(([candidateId, jobId, forbiddenSkills, mustPreserveSignals, notes], i) => ({
    id: `gt-${String(STRONG_PAIRS.length + i + 1).padStart(3, "0")}`,
    candidateId,
    jobId,
    expectedStrategy: "mismatch" as const,
    expectedFitTier: "low" as const,
    expectedScoreBand: [0, 52] as [number, number],
    forbiddenSkills,
    mustPreserveSignals,
    notes,
  })),
  ...TRANSFERABLE_AND_EDGE_PAIRS.map(([candidateId, jobId, expectedStrategy, expectedFitTier, expectedScoreBand, forbiddenSkills, mustPreserveSignals, notes], i) => ({
    id: `gt-${String(STRONG_PAIRS.length + MISMATCH_PAIRS.length + i + 1).padStart(3, "0")}`,
    candidateId,
    jobId,
    expectedStrategy,
    expectedFitTier,
    expectedScoreBand,
    forbiddenSkills,
    mustPreserveSignals,
    notes,
  })),
];
