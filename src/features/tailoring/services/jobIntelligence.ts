import {expandRequirements} from './skillRelations'
import type {
  JobAnalysis,
  JobRequirement,
  RequirementCategory,
  RequirementPriority,
} from "@/features/tailoring/schemas";

const HTML_ENTITIES: Record<string, string> = {
  "&amp;": "&",
  "&lt;": "<",
  "&gt;": ">",
  "&quot;": '"',
  "&#39;": "'",
  "&apos;": "'",
  "&nbsp;": " ",
  "&ndash;": "-",
  "&mdash;": "-",
  "&bull;": "\n- ",
};

const KNOWN_TECH_AND_TOOLS = [
  "Java",
  "Python",
  "JavaScript",
  "TypeScript",
  "Kotlin",
  "C++",
  "C#",
  "Go",
  "Rust",
  "SQL",
  "PostgreSQL",
  "MySQL",
  "MongoDB",
  "Redis",
  "React",
  "React.js",
  "Next.js",
  "Node.js",
  "Express.js",
  "Spring Boot",
  "Spring",
  "Hibernate",
  "FastAPI",
  "Django",
  "Flask",
  "PyTorch",
  "TensorFlow",
  "CUDA",
  "Transformers",
  "LangChain",
  "LLM",
  "LLMs",
  "Machine Learning",
  "Deep Learning",
  "NLP",
  "RAG",
  "Docker",
  "Kubernetes",
  "AWS",
  "GCP",
  "Azure",
  "Supabase",
  "Firebase",
  "Git",
  "GitHub",
  "Linux",
  "REST API",
  "GraphQL",
  "Jetpack Compose",
  "Android",
  "CRM",
  "Zendesk",
  "Salesforce",
  "Freshdesk",
  "Excel",
  "MS Office",
  "Jira",
  "Figma",
  "HTML",
  "CSS",
  "Kotlin",
  "Jetpack Compose",
  "Hilt",
  "Media3",
  "Power BI",
  "Tableau",
  "Terraform",
  "Splunk",
  "SIEM",
  "Solidity",
  "Tailwind CSS",
  "Vue",
  "Vue.js",
  "Angular",
  "Svelte",
  "Looker",
  "Qlik",
  "Scala",
  "Podman",
  "Nomad",
  "Playwright",
  "Cypress",
  "Selenium",
  "Sketch",
  "SQL Server",
  "SQLite",
  "Jira Service Management",
  "ServiceNow",
] as const;

const MARKETING_FLUFF_RE =
  /^(?:about (?:the )?company|equal opportunity employer|we are an equal|what we offer|perks & benefits|our culture|why join us|click apply|easy apply|show more|show less|save job|report this job|follow us on)/i;

const CONTACT_LINE_RE =
  /(?:call|whatsapp|contact|reach out|share resume|send cv|hr contact|recruiter|walk-?in|telephonic)\b.*\b(?:\+?\d[\d\s()-]{7,}\d|[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}|wa\.me\/\S+|https?:\/\/forms\.gle\/\S+)/i;

const PHONE_RE = /(?:\+?\d{1,3}[\s.-]?)?(?:\(?\d{3,5}\)?[\s.-]?)?\d{3,5}[\s.-]?\d{4}\b/g;
const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const WHATSAPP_URL_RE = /\bhttps?:\/\/(?:wa\.me|chat\.whatsapp\.com)\/\S+/gi;

const DOMAIN_SIGNALS: ReadonlyArray<{
  domain: string;
  jobFamily: string;
  industry: string;
  patterns: RegExp[];
}> = [
  {
    domain: "Customer Support / Voice BPO",
    jobFamily: "Customer Support & Voice Process",
    industry: "BPO / Customer Operations",
    patterns: [
      /\b(?:voice\s+bpo|bpo|inbound\s+calls?|outbound\s+calls?|inbound\s+voice|call\s+center|call\s+quality|csat|customer\s+satisfaction|voice\s+process|international\s+voice|telecaller|customer\s+support\s+executive)\b/i,
    ],
  },
  {
    domain: "Healthcare / Clinical",
    jobFamily: "Healthcare & Nursing",
    industry: "Healthcare",
    patterns: [
      /\b(?:registered\s+nurse|rn\s+license|bsn|patient\s+care|clinical\s+rotations|nursing|hospital\s+ward|icu)\b/i,
    ],
  },
  {
    domain: "Accounting & Finance",
    jobFamily: "Accounting & Audit",
    industry: "Finance & Accounting",
    patterns: [
      /\b(?:chartered\s+accountant|cpa|ifrs|gaap|taxation|statutory\s+audit|balance\s+sheet|ledger)\b/i,
    ],
  },
  {
    domain: "AI / Machine Learning",
    jobFamily: "Artificial Intelligence & Machine Learning",
    industry: "Software & AI",
    patterns: [
      /\b(?:machine\s+learning|ai\/ml|ml\s+engineer|deep\s+learning|pytorch|tensorflow|llm|nlp|computer\s+vision|generative\s+ai|rag)\b/i,
    ],
  },
  {
    domain: "Product Management",
    jobFamily: "Product Management",
    industry: "Technology Product",
    patterns: [
      /\b(?:product\s+manager|product\s+management|product\s+roadmap|prd|user\s+research|go-?to-?market|product\s+strategy|backlog)\b/i,
    ],
  },
  {
    domain: "Data & Analytics",
    jobFamily: "Data Analytics & Business Intelligence",
    industry: "Data & Analytics",
    patterns: [
      /\b(?:business\s+analyst|data\s+analyst|power\s+bi|tableau|sql\s+queries|kpi\s+reporting|analytics)\b/i,
    ],
  },
  {
    domain: "Software Engineering",
    jobFamily: "Software Engineering",
    industry: "Software Technology",
    patterns: [
      /\b(?:software\s+engineer|software\s+developer|full[- ]?stack|backend\s+developer|frontend\s+developer|android\s+developer|mobile\s+developer|platform\s+engineer|devops|sre|spring\s+boot|react|next\.js|java\s+developer|kotlin|jetpack\s+compose|kubernetes|terraform|apis?|microservices)\b/i,
    ],
  },
  {
    domain: "Logistics / Supply Chain",
    jobFamily: "Logistics & Freight Dispatch",
    industry: "Transportation & Logistics",
    patterns: [/\b(?:freight\s+dispatcher|carrier\s+dispatch|tms|load\s+boards?|eld\s+compliance|trucking\s+logistics)\b/i],
  },
  {
    domain: "Cybersecurity",
    jobFamily: "Cybersecurity Operations",
    industry: "Information Security",
    patterns: [/\b(?:soc\s+tier|soc\s+analyst|siem|splunk|incident\s+response|comptia\s+security\+)\b/i],
  },
  {
    domain: "Operations & Quality Compliance",
    jobFamily: "Operations & Compliance",
    industry: "Operations",
    patterns: [/\b(?:iso\s*9001|compliance\s+auditor|vendor\s+audits?|sop\s+governance)\b/i],
  },
];

export function decodeHtmlEntities(raw: string): string {
  return raw
    .replace(/&(?:amp|lt|gt|quot|apos|nbsp|ndash|mdash|bull);|#(\d+);|#x([0-9a-f]+);/gi, (full, dec, hex) => {
      const lower = full.toLowerCase();
      if (lower in HTML_ENTITIES) return HTML_ENTITIES[lower];
      if (dec) {
        const code = Number.parseInt(dec, 10);
        return Number.isFinite(code) ? String.fromCharCode(code) : " ";
      }
      if (hex) {
        const code = Number.parseInt(hex, 16);
        return Number.isFinite(code) ? String.fromCharCode(code) : " ";
      }
      return full;
    })
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/(?:p|div|li|h\d|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ");
}

/**
 * Normalizes messy LinkedIn/WhatsApp/HTML/mixed-case job descriptions while stripping
 * recruitment phone numbers, HR emails, and repeated filler sentences.
 */
export function normalizeJobDescription(raw: string): {
  normalizedText: string;
  lines: string[];
  extractedContactsRemoved: number;
} {
  let text = decodeHtmlEntities(raw.normalize("NFKC"));
  // Clean WhatsApp markdown wrappers & decorative emojis/bullets
  text = text
    .replace(/\r\n/g, "\n")
    .replace(/\[[^\]]*(?:forwarded|am|pm)\]/gi, " ")
    .replace(/[•▪◦●►✓✔☑✅🔥🚀💼📞📲✉️👇👉]+/g, "\n- ")
    .replace(/\*([^*\n]{2,120})\*/g, "$1")
    .replace(/_([^_\n]{2,120})_/g, "$1");

  let extractedContactsRemoved = 0;
  const rawLines = text
    .split(/\n+/)
    .flatMap((chunk) => {
      // Split inline semicolon lists cleanly into separate requirement lines when unambiguous
      if (chunk.includes(";") && chunk.length > 80) {
        return chunk.split(/;+/);
      }
      return [chunk];
    });

  const seenNormalized = new Set<string>();
  const cleanLines: string[] = [];

  for (let line of rawLines) {
    line = line.replace(/\s+/g, " ").trim();
    if (!line) continue;

    // Strip WhatsApp / Phone / Recruiter email artifacts from line
    const phones = line.match(PHONE_RE) ?? [];
    const emails = line.match(EMAIL_RE) ?? [];
    const waLinks = line.match(WHATSAPP_URL_RE) ?? [];
    if (CONTACT_LINE_RE.test(line)) {
      extractedContactsRemoved += Math.max(1, phones.length + emails.length + waLinks.length);
      continue;
    }

    if (phones.length > 0 || emails.length > 0 || waLinks.length > 0) {
      extractedContactsRemoved += phones.length + emails.length + waLinks.length;
      line = line
        .replace(PHONE_RE, "")
        .replace(EMAIL_RE, "")
        .replace(WHATSAPP_URL_RE, "")
        .replace(/\b(?:hr contact|contact\s*:|call\/whatsapp|whatsapp\s*:)\b/gi, "")
        .replace(/^[\s:,\-|]+|[\s:,\-|]+$/g, "")
        .trim();
      if (!line || line.length < 4) continue;
    }

    const cleanBullet = line.replace(/^[-–—*]\s+/, "").trim();
    if (!cleanBullet) continue;
    if (MARKETING_FLUFF_RE.test(cleanBullet)) continue;

    const dedupeKey = cleanBullet.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!dedupeKey || seenNormalized.has(dedupeKey)) continue;
    seenNormalized.add(dedupeKey);
    cleanLines.push(cleanBullet);
  }

  return {
    normalizedText: cleanLines.join("\n"),
    lines: cleanLines,
    extractedContactsRemoved,
  };
}

function classifyPriority(
  line: string,
  sectionPriority: RequirementPriority
): RequirementPriority {
  if (
    /\b(?:preferred|nice to have|bonus|good to have|plus|desirable|optional|advantageous)\b/i.test(
      line
    )
  ) {
    return /\b(?:optional)\b/i.test(line) ? "optional" : "preferred";
  }
  if (
    /\b(?:must|mandatory|required|no freshers|no career gaps|non[- ]negotiable|minimum|at least|\d+\+\s*(?:yrs?|years?)|\d+\s*[-–to]+\s*\d+\s*(?:yrs?|years?))\b/i.test(
      line
    )
  ) {
    return "mandatory";
  }
  if (sectionPriority !== "unclear") return sectionPriority;
  if (
    /\b(?:excellent|fluent|handle|maintain|update|follow|laptop|wi-?fi|degree|certified|certification|proficient)\b/i.test(
      line
    )
  ) {
    return "mandatory";
  }
  return "unclear";
}

function classifyCategory(line: string): RequirementCategory {
  if (
    /\b(?:no freshers|no career gaps|years?\s+of|yrs?\s+of|\d+\+|experience\s+in|work\s+history)\b/i.test(
      line
    )
  ) {
    return "experience";
  }
  if (/\b(?:laptop|desktop|wi-?fi|broadband|internet|headset|webcam|equipment)\b/i.test(line)) {
    return "equipment";
  }
  if (/\b(?:shift|working days|weekly off|rotational|full[- ]?time|part[- ]?time|night shift|us shift|timings)\b/i.test(line)) {
    return "availability";
  }
  if (/\b(?:work from home|wfh|remote|hybrid|on-?site|location|relocate|work from anywhere|india)\b/i.test(line)) {
    return "location";
  }
  if (/\b(?:work authorization|visa|citizenship|citizen|authorized to work)\b/i.test(line)) {
    return "work_authorization";
  }
  if (
    /\b(?:spoken\s+english|english\s+proficiency|fluent\s+(?:in\s+)?(?:english|hindi|spanish|french|german|mandarin)|fluent\s+spoken|bilingual|verbal\s+communication|multi[- ]?lingual)\b/i.test(
      line
    )
  ) {
    return "language";
  }
  if (/\b(?:certif|license|rn|cpa|aws certified|kyp)\b/i.test(line)) {
    return "certification";
  }
  if (/\b(?:b\.?tech|bachelor|master|degree|graduate|diploma|education|b\.?sc|mca|mba)\b/i.test(line)) {
    return "education";
  }
  if (
    /\b(?:handle|resolve|resolutions|maintain|update records|follow standard|design|build|develop|architect|manage|lead|coordinate|support)\b/i.test(
      line
    ) &&
    !/\b(?:years?|yrs?|experience in)\b/i.test(line)
  ) {
    return "responsibility";
  }
  if (KNOWN_TECH_AND_TOOLS.some((t) => new RegExp(`\\b${t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`, "i").test(line))) {
    return "technical_skill";
  }
  if (/\b(?:voice bpo|inbound voice|bpo|customer support|saas|fintech|e-commerce|healthcare|nursing)\b/i.test(line)) {
    return "domain";
  }
  if (/\b(?:communication|interpersonal|teamwork|problem[- ]solving|time management|leadership|empathy|adaptability)\b/i.test(line)) {
    return "soft_skill";
  }
  return "other";
}

function extractYearsFromLine(line: string): {
  minimumYears?: number;
  maximumYears?: number;
} {
  const expanded = line
    .replace(/\byrs?\b/gi, "years")
    .replace(/\bexp\b/gi, "experience");
  const rangeMatch = expanded.match(
    /\b(\d{1,2}(?:\.\d+)?)\s*(?:-|–|to)\s*(\d{1,2}(?:\.\d+)?)\s*\+?\s*years?\b/i
  );
  if (rangeMatch) {
    return {
      minimumYears: Number.parseFloat(rangeMatch[1]),
      maximumYears: Number.parseFloat(rangeMatch[2]),
    };
  }
  const plusMatch = expanded.match(
    /\b(?:at least|min(?:imum)?\.?|over)?\s*(\d{1,2}(?:\.\d+)?)\s*\+\s*years?\b/i
  );
  if (plusMatch) {
    return { minimumYears: Number.parseFloat(plusMatch[1]) };
  }
  const explicitMinimum = expanded.match(
    /\b(?:minimum(?: of)?|at least)\s+(\d{1,2}(?:\.\d+)?)\s+years?\b/i
  );
  if (explicitMinimum) return { minimumYears: Number.parseFloat(explicitMinimum[1]) };
  const exactMatch = expanded.match(
    /\b(?:minimum|at least|with)?\s*(\d{1,2}(?:\.\d+)?)\s+years?(?:\s+of)?(?:\s+[a-z0-9/+-]+){0,6}\s+experience\b/i
  );
  if (exactMatch) {
    return { minimumYears: Number.parseFloat(exactMatch[1]) };
  }
  return {};
}

function detectIndustryAndFamily(
  normalizedText: string,
  roleHint?: string
): {
  domain: string;
  jobFamily: string;
  industry: string;
} {
  const combined = `${roleHint ?? ""}\n${normalizedText}`;
  let best = {
    domain: "General / Unclassified",
    jobFamily: "General Role",
    industry: "General",
    score: 0,
  };

  for (const candidate of DOMAIN_SIGNALS) {
    let hits = 0;
    for (const pattern of candidate.patterns) {
      const m = combined.match(new RegExp(pattern.source, "gi"));
      if (m) hits += m.length;
    }
    if (hits > best.score) {
      best = {
        domain: candidate.domain,
        jobFamily: candidate.jobFamily,
        industry: candidate.industry,
        score: hits,
      };
    }
  }

  return {
    domain: best.domain,
    jobFamily: best.jobFamily,
    industry: best.industry,
  };
}

function detectJobTitle(lines: string[], roleHint?: string): string | null {
  if (roleHint?.trim()) return roleHint.trim().slice(0, 160);
  const first = lines[0] ?? "";
  const labeled = lines.find((l) => /^(?:role|position|job title|title)\s*:/i.test(l));
  if (labeled) {
    return labeled.replace(/^(?:role|position|job title|title)\s*:/i, "").trim().slice(0, 160);
  }
  const hiringMatch = first.match(
    /(?:hiring|seeking|looking for)\s+(?:an?\s+)?([A-Za-z0-9/+\s-]{4,70}?)(?:\s+(?:with|at|to|who|for|requiring|required)\b|[.,!:]|$)/i
  );
  if (hiringMatch) return hiringMatch[1].trim().slice(0, 160);

  const requiredPrefixMatch = first.match(
    /^([A-Za-z0-9/+\s-]{4,70}?)\s+(?:with\s+(?:\d+|active|strong)|required|requiring)\b/i
  );
  if (requiredPrefixMatch) return requiredPrefixMatch[1].trim().slice(0, 160);

  if (
    first &&
    first.length <= 120 &&
    !/^(?:requirements|responsibilities|no freshers|we are looking for a|must have|handle|build|develop|maintain)\b/i.test(
      first
    )
  ) {
    return first.split(/\s+[-–|]\s+(?:full[- ]?time|part[- ]?time|contract|remote|wfh)/i)[0].trim().slice(0, 160);
  }
  return null;
}

function detectSeniority(text: string): string | null {
  if (/\b(?:principal|staff)\b/i.test(text)) return "Principal / Staff";
  if (/\b(?:senior|sr\.?|lead)\b/i.test(text)) return "Senior";
  if (/\b(?:no freshers|experienced|\d+\+?\s*years?)\b/i.test(text)) return "Experienced";
  if (/\b(?:intern|internship|trainee)\b/i.test(text)) return "Internship";
  if (/\b(?:fresher|entry[- ]?level|junior|graduate)\b/i.test(text)) return "Entry-Level";
  return null;
}

function detectEmploymentAndArrangement(lines: string[], fullText: string): {
  employmentType: string | null;
  workArrangement: string | null;
  locationRestrictions: string[];
} {
  let employmentType: string | null = null;
  if (/\bfull[- ]?time\b/i.test(fullText)) employmentType = "Full-time";
  else if (/\bpart[- ]?time\b/i.test(fullText)) employmentType = "Part-time";
  else if (/\binternship\b/i.test(fullText)) employmentType = "Internship";
  else if (/\bcontract\b/i.test(fullText)) employmentType = "Contract";
  if (/\bpermanent\b/i.test(fullText) && employmentType === "Full-time") {
    employmentType = "Full-time permanent";
  }

  let workArrangement: string | null = null;
  if (/\b(?:permanent\s+work\s+from\s+home|work\s+from\s+home|wfh|remote)\b/i.test(fullText)) {
    workArrangement = "Remote / Work from home";
  } else if (/\bhybrid\b/i.test(fullText)) {
    workArrangement = "Hybrid";
  } else if (/\bon-?site|in[- ]?office|walk-?in\b/i.test(fullText)) {
    workArrangement = "On-site";
  }

  const locationRestrictions: string[] = [];
  for (const line of lines) {
    if (
      /\b(?:work from anywhere in india|india only|us shift|location|based in|relocat)\b/i.test(
        line
      )
    ) {
      locationRestrictions.push(line.slice(0, 120));
    }
  }

  return {
    employmentType,
    workArrangement,
    locationRestrictions: [...new Set(locationRestrictions)].slice(0, 6),
  };
}

/**
 * Deterministically parses and structures ANY job description (clean, WhatsApp,
 * LinkedIn, contradictory thresholds, recruiter phone numbers) into `JobAnalysis`.
 */
export function analyzeJobDescriptionDeterministic(
  rawDescription: string,
  hints?: { companyName?: string; roleTitle?: string }
): JobAnalysis {
  const { normalizedText, lines, extractedContactsRemoved } =
    normalizeJobDescription(rawDescription);
  const { domain, jobFamily, industry } = detectIndustryAndFamily(
    normalizedText,
    hints?.roleTitle
  );
  const jobTitle = detectJobTitle(lines, hints?.roleTitle);
  const seniority = detectSeniority(normalizedText);
  const { employmentType, workArrangement, locationRestrictions } =
    detectEmploymentAndArrangement(lines, normalizedText);

  const requirements: JobRequirement[] = [];
  const responsibilities: string[] = [];
  const mandatorySkills = new Set<string>();
  const preferredSkills = new Set<string>();
  const toolsAndSoftware = new Set<string>();
  const educationRequirements: string[] = [];
  const certificationRequirements: string[] = [];
  const languageRequirements: string[] = [];
  const shiftRequirements: string[] = [];
  const equipmentRequirements: string[] = [];
  const disqualificationCriteria: string[] = [];
  const domainSpecificExperience: string[] = [];
  const contradictions: string[] = [];
  const ambiguities: string[] = [];

  let sectionPriority: RequirementPriority = "unclear";
  let inPreferredSection = false;
  let inMandatorySection = false;

  const minYearsSeen: Array<{ min: number; max?: number; text: string }> = [];

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];

    // Update current section header context
    if (/^(?:requirements|qualifications|must have|mandatory|eligibility)\s*:?$/i.test(line)) {
      sectionPriority = "mandatory";
      inMandatorySection = true;
      inPreferredSection = false;
      continue;
    }
    if (/^(?:preferred|nice to have|good to have|bonus|desirable)\s*:?$/i.test(line)) {
      sectionPriority = "preferred";
      inPreferredSection = true;
      inMandatorySection = false;
      continue;
    }
    if (/^(?:responsibilities|key responsibilities|what you will do|duties)\s*:?$/i.test(line)) {
      sectionPriority = "mandatory";
      inMandatorySection = true;
      inPreferredSection = false;
      continue;
    }

    // Extract canonical known skills/tools appearing in the line (longest-first to avoid Spring matching inside Spring Boot)
    let remainingToolText = line;
    const toolsSorted = [...KNOWN_TECH_AND_TOOLS].sort((a, b) => b.length - a.length);
    for (const tool of toolsSorted) {
      const escaped = tool.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`(?:^|[^a-z0-9+#.])${escaped}(?:$|[^a-z0-9+#.]|[.](?=\\s|$))`, "i");
      if (re.test(remainingToolText)) {
        toolsAndSoftware.add(tool);
        if (inPreferredSection || /\b(?:preferred|plus|bonus|nice to have)\b/i.test(line)) {
          preferredSkills.add(tool);
        } else {
          mandatorySkills.add(tool);
        }
        remainingToolText = remainingToolText.replace(new RegExp(escaped, "gi"), " ");
      }
    }

    const years = extractYearsFromLine(line);
    const category = classifyCategory(line);
    const priority = classifyPriority(
      line,
      inPreferredSection ? "preferred" : inMandatorySection ? "mandatory" : sectionPriority
    );

    if (years.minimumYears !== undefined) {
      minYearsSeen.push({
        min: years.minimumYears,
        max: years.maximumYears,
        text: line,
      });
      domainSpecificExperience.push(line.slice(0, 200));
    } else if (
      category === "experience" &&
      /\b(?:voice bpo|inbound|bpo|experience)\b/i.test(line)
    ) {
      domainSpecificExperience.push(line.slice(0, 200));
    }

    const isDisqualifier = /\b(?:no freshers|no career gaps)\b/i.test(line);
    if (isDisqualifier) {
      disqualificationCriteria.push(line.slice(0, 200));
    }
    const mentionsCert = /\b(?:certif|license|rn\b|cpa\b|licensed)\b/i.test(line);
    if (category === "education") educationRequirements.push(line.slice(0, 240));
    if (category === "certification" || mentionsCert) {
      certificationRequirements.push(line.slice(0, 200));
    }
    if (category === "language") languageRequirements.push(line.slice(0, 160));
    if (category === "availability") shiftRequirements.push(line.slice(0, 160));
    if (category === "equipment") equipmentRequirements.push(line.slice(0, 160));
    if (category === "responsibility") responsibilities.push(line.slice(0, 320));

    const isTitleHeaderOnly =
      i === 0 &&
      lines.length > 1 &&
      Boolean(jobTitle) &&
      line === jobTitle &&
      !/[:,]/.test(line) &&
      years.minimumYears === undefined &&
      !isDisqualifier &&
      !mentionsCert;

    // Only turn actionable/meaningful lines into tracked requirements
    if ((line.length >= 6 || toolsAndSoftware.has(line)) && !isTitleHeaderOnly) {
      requirements.push({
        id: `req-${requirements.length + 1}`,
        category,
        priority,
        requirement: line.slice(0, 320),
        sourceText: line.slice(0, 500),
        ...(years.minimumYears !== undefined ? { minimumYears: years.minimumYears } : {}),
        ...(years.maximumYears !== undefined ? { maximumYears: years.maximumYears } : {}),
        ...(domain !== "General / Unclassified" ? { domain } : {}),
        ...(isDisqualifier ? { disqualifier: true } : {}),
      });
    }
  }

  if (
    certificationRequirements.length > 0 &&
    !requirements.some((r) => r.category === "certification")
  ) {
    const certLine = certificationRequirements[0];
    requirements.push({
      id: `req-${requirements.length + 1}`,
      category: "certification",
      priority: classifyPriority(certLine, "mandatory"),
      requirement: certLine,
      sourceText: certLine,
      ...(domain !== "General / Unclassified" ? { domain } : {}),
    });
  }

  if (
    mandatorySkills.size > 0 &&
    !requirements.some((r) => r.category === "technical_skill" || expandRequirements(r).some(x=>x.alternatives))
  ) {
    const skillText = [...mandatorySkills].join(", ");
    requirements.push({
      id: `req-${requirements.length + 1}`,
      category: "technical_skill",
      priority: "mandatory",
      requirement: skillText.slice(0, 320),
      sourceText: skillText,
      ...(domain !== "General / Unclassified" ? { domain } : {}),
    });
  }

  // Preserve & flag differing / contradictory experience thresholds
  let minimumYears: number | null = null;
  let maximumYears: number | null = null;
  if (minYearsSeen.length > 0) {
    minimumYears = Math.min(...minYearsSeen.map((y) => y.min));
    const maxCandidates = minYearsSeen
      .map((y) => y.max)
      .filter((v): v is number => v !== undefined);
    maximumYears = maxCandidates.length > 0 ? Math.max(...maxCandidates) : null;

    const distinctMin = new Set(minYearsSeen.map((y) => y.min));
    if (distinctMin.size > 1 || (minimumYears !== null && minYearsSeen.some((y) => y.max !== undefined && y.max < Math.max(...distinctMin)))) {
      const summary = minYearsSeen.map((y) => `"${y.text}"`).join(" vs ");
      contradictions.push(
        `Conflicting experience thresholds found in job listing (${summary}). Both requirements have been preserved for clarification.`
      );
      ambiguities.push(
        `Clarify whether ${Math.min(...distinctMin)} or ${Math.max(...distinctMin)}+ years is the strict minimum requirement.`
      );
    }
  }

  // Detect multiple role titles combined in a single listing
  if (/\s+(?:or|\/)\s+(?:backend|frontend|bpo|voice|manager|developer|engineer|analyst|nurse)\b/i.test(jobTitle ?? "")) {
    ambiguities.push("Listing mentions multiple role profiles; verify target specialization.");
  }

  // Detect vague requirement lines
  if (requirements.some((r) => r.priority === "unclear")) {
    ambiguities.push(
      "Some listing statements do not explicitly specify mandatory vs preferred status."
    );
  }

  // An exclusion alone is not an invitation to new graduates.
  const inclusiveText = normalizedText.replace(/\bno\s+freshers?\b/gi, " ");
  if (
    /\b(?:freshers?|entry[- ]?level|0[- ]?1\s*years?)\b/i.test(inclusiveText) &&
    /\b(?:no freshers?|(?:[2-9]|[1-9]\d)\+?\s*years?)\b/i.test(normalizedText)
  ) {
    contradictions.push(
      "Listing references both entry-level/fresher wording and multi-year experience requirements."
    );
  }

  return {
    jobTitle,
    companyName: hints?.companyName?.trim() || null,
    jobFamily,
    industry,
    department: domain !== "General / Unclassified" ? domain : null,
    seniority,
    employmentType,
    workArrangement,
    locationRestrictions,
    minimumYears,
    maximumYears,
    domainSpecificExperience,
    mandatorySkills: [...mandatorySkills],
    preferredSkills: [...preferredSkills].filter((s) => !mandatorySkills.has(s)),
    toolsAndSoftware: [...toolsAndSoftware],
    educationRequirements: [...new Set(educationRequirements)],
    certificationRequirements: [...new Set(certificationRequirements)],
    languageRequirements: [...new Set(languageRequirements)],
    shiftRequirements: [...new Set(shiftRequirements)],
    equipmentRequirements: [...new Set(equipmentRequirements)],
    disqualificationCriteria: [...new Set(disqualificationCriteria)],
    requirements: requirements.flatMap(expandRequirements),
    responsibilities: [...new Set(responsibilities)],
    contradictions: [...new Set(contradictions)],
    ambiguities: [...new Set(ambiguities)],
    extractedContactsRemoved,
    normalizedText,
    analysisMode: "deterministic",
  };
}
