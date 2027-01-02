import { matchGroup, matchSkillFamilyTransfer } from './skillRelations'
import type {
  CareerEvidence,
  CompatibilityWarning,
  EligibilityAnalysis,
  EligibilityDimensionLabel,
  ExperienceCalculationReport,
  FollowUpAnswer,
  JobAnalysis,
  JobRequirement,
  RequirementEvidenceMatch,
  TailoringStrategy,
} from "@/features/tailoring/schemas";
import { analyzeResume } from "@/lib/resume/analysis";
import type { ResumeTemplateId, TailoredResumeContent } from "@/types/resume";

const STOPWORDS = new Set([
  "the", "and", "for", "with", "from", "that", "this", "into", "your", "our", "you",
  "are", "will", "have", "has", "was", "were", "can", "must", "should", "required",
  "preferred", "experience", "years", "work", "working", "role", "job", "all",
  "able", "good", "strong", "using", "across", "within",
]);

const SEMANTIC_TOKEN_SYNONYMS: Record<string, string[]> = {
  accessible: ["accessibility", "wcag", "aria"],
  accessibility: ["accessible", "wcag", "aria"],
  wcag: ["accessible", "accessibility"],
  components: ["component", "ui", "interface", "interfaces", "portals", "views"],
  web: ["nextjs", "next.js", "react", "frontend", "portals"],
  postgresql: ["postgres", "pgsql", "sql"],
  postgres: ["postgresql", "pgsql"],
  kubernetes: ["k8s", "eks", "gke"],
  k8s: ["kubernetes"],
  ci: ["ci/cd", "github actions"],
};

function evidenceContainsToken(evText: string, token: string): boolean {
  if (evText.includes(token)) return true;
  const syns = SEMANTIC_TOKEN_SYNONYMS[token];
  if (syns && syns.some((s) => evText.includes(s))) return true;
  return false;
}

function significantTokens(text: string): string[] {
  return [
    ...new Set(
      (text.toLowerCase().match(/[a-z0-9+#.-]{2,}/g) ?? []).filter(
        (tok) => !STOPWORDS.has(tok) && tok.length >= 2
      )
    ),
  ];
}

function buildEvidenceText(ev: CareerEvidence): string {
  return [
    ev.title,
    ev.subtitle ?? "",
    ev.statement,
    ev.technologies.join(" "),
    ev.responsibilities.join(" "),
  ]
    .join(" ")
    .toLowerCase();
}

function matchSingleRequirement(
  req: JobRequirement,
  evidencePool: CareerEvidence[],
  expReport: ExperienceCalculationReport,
  targetDomain: string,
  answerByReqId: Map<string, FollowUpAnswer>,
  jobAnalysis: JobAnalysis
): RequirementEvidenceMatch {
  const answer = answerByReqId.get(req.id);
  if (answer?.status === "not_applicable") {
    return {
      requirementId: req.id,
      requirement: req.requirement,
      category: req.category,
      priority: req.priority,
      status: "NOT_APPLICABLE",
      evidenceIds: [],
      explanation: "Marked as not applicable by candidate.",
    };
  }

  // User explicitly answered follow-up confirmation
  if (answer?.status === "answered") {
    if (answer.yesNo === false) {
      return {
        requirementId: req.id,
        requirement: req.requirement,
        category: req.category,
        priority: req.priority,
        status: "CONFIRMED_MISSING",
        evidenceIds: [],
        explanation: "Candidate confirmed they do not hold this qualification.",
      };
    }
    if (answer.yesNo === true || (answer.textValue && answer.textValue.trim().length > 2) || (answer.numericValue ?? 0) > 0) {
      const detailSummary = [
        answer.followUpDetails?.organization,
        answer.followUpDetails?.duration,
        answer.followUpDetails?.responsibilities,
        answer.textValue,
        answer.numericValue !== undefined ? `${answer.numericValue} years` : "",
      ]
        .filter(Boolean)
        .join(" — ");
      return {
        requirementId: req.id,
        requirement: req.requirement,
        category: req.category,
        priority: req.priority,
        status:
          req.minimumYears &&
          answer.numericValue !== undefined &&
          answer.numericValue < req.minimumYears
            ? "PARTIAL_MATCH"
            : "DIRECT_MATCH",
        evidenceIds: [`answer-${req.id}`],
        explanation: detailSummary
          ? `Confirmed by candidate: ${detailSummary}`
          : "Confirmed directly by candidate response.",
      };
    }
  }

  if (req.alternatives) return matchGroup(req,evidencePool);
  const reqLower = req.requirement.toLowerCase();

  if (/\bno career gaps\b/i.test(reqLower)) {
    return {
      requirementId: req.id,
      requirement: req.requirement,
      category: req.category,
      priority: req.priority,
      status: "UNVERIFIED",
      evidenceIds: [],
      explanation:
        expReport.hasIncompleteDates
          ? "Employment continuity is unverified (incomplete or ongoing study dates; career gaps are never inferred)."
          : "Continuous career eligibility cannot be assumed from resume dates alone without candidate confirmation.",
    };
  }

  // 1. Disqualification check: "No freshers" (defer to minimumYears if line also specifies years threshold)
  if (/\bno freshers\b/i.test(reqLower)) {
    if (expReport.isStudentOrFresherLikely || expReport.totalProfessionalMonths === 0) {
      const nonAcademicEvidence = evidencePool
        .filter((e) => e.sourceSection === "experience")
        .map((e) => e.id);
      return {
        requirementId: req.id,
        requirement: req.requirement,
        category: req.category,
        priority: req.priority,
        status: expReport.totalElapsedMonths >= 6 ? "PARTIAL_MATCH" : "UNVERIFIED",
        evidenceIds: nonAcademicEvidence,
        explanation:
          expReport.totalProfessionalMonths === 0
            ? "Candidate profile reflects student/internship/freelance stage with no verified full-time post-graduation employment."
            : "Verified full-time professional experience meets non-fresher threshold.",
      };
    }
    if (req.minimumYears === undefined) {
      return {
        requirementId: req.id,
        requirement: req.requirement,
        category: req.category,
        priority: req.priority,
        status: "DIRECT_MATCH",
        evidenceIds: evidencePool.filter((e) => e.sourceSection === "experience").map((e) => e.id),
        explanation: `Verified non-fresher work history (${Math.round(expReport.totalProfessionalMonths / 12 * 10) / 10} yrs).`,
      };
    }
  }

  // 2. Domain / Years experience thresholds
  if (req.category === "experience" || req.minimumYears !== undefined) {
    const isVoiceOrSupportReq =
      /\b(?:voice|bpo|inbound|call\s+center|customer\s+service|customer\s+support)\b/i.test(
        reqLower
      );
    const verifiedDomainMonths = isVoiceOrSupportReq
      ? evidencePool.some((e) =>
          /\b(?:bpo|inbound\s+call|outbound\s+call|voice\s+process|call\s+center|telecaller)\b/i.test(
            buildEvidenceText(e)
          )
        )
        ? expReport.domainSpecificMonths
        : 0
      : expReport.domainSpecificMonths;
    const verifiedYears = Math.round((verifiedDomainMonths / 12) * 10) / 10;

    // Look for international / US client or troubleshooting transferable evidence (NOT direct voice BPO!)
    const transferableEvidence = evidencePool.filter((ev) => {
      if (ev.sourceSection !== "experience") return false;
      const text = buildEvidenceText(ev);
      const hasUsExposure = /\b(?:us|united states|san francisco|american|remote)\b/i.test(reqLower)
        ? /\b(?:us|united states|san francisco|remote)\b/i.test(text)
        : false;
      const hasClientTroubleshooting = /\b(?:client|stakeholder|troubleshoot|support|record|resolution)\b/i.test(
        text
      );
      return hasUsExposure || hasClientTroubleshooting;
    });

    if (req.minimumYears !== undefined) {
      const reqSkillsInExpLine = jobAnalysis.mandatorySkills.filter((skill) =>
        reqLower.includes(skill.toLowerCase())
      );
      const poolTextForSkills = evidencePool.map(buildEvidenceText).join(" ");
      const missingInlineSkill = reqSkillsInExpLine.find(
        (skill) => !evidenceContainsToken(poolTextForSkills, skill.toLowerCase())
      );
      if (verifiedYears >= req.minimumYears && !missingInlineSkill) {
        return {
          requirementId: req.id,
          requirement: req.requirement,
          category: req.category,
          priority: req.priority,
          status: "DIRECT_MATCH",
          evidenceIds: evidencePool
            .filter((e) => e.sourceSection === "experience")
            .map((e) => e.id),
          explanation: `Verified ~${verifiedYears} years of relevant experience meets ${req.minimumYears}+ year threshold.`,
        };
      }
      if (verifiedYears >= req.minimumYears && missingInlineSkill) {
        return {
          requirementId: req.id,
          requirement: req.requirement,
          category: req.category,
          priority: req.priority,
          status: "PARTIAL_MATCH",
          evidenceIds: evidencePool
            .filter((e) => e.sourceSection === "experience")
            .map((e) => e.id),
          explanation: `Duration aligns (~${verifiedYears} years), while required skill "${missingInlineSkill}" remains unverified.`,
        };
      }
      if (verifiedDomainMonths > 0) {
        return {
          requirementId: req.id,
          requirement: req.requirement,
          category: req.category,
          priority: req.priority,
          status: "PARTIAL_MATCH",
          evidenceIds: evidencePool
            .filter((e) => e.sourceSection === "experience")
            .map((e) => e.id),
          explanation: `Verified ~${verifiedYears} years in target domain is below required ${req.minimumYears}+ years.`,
        };
      }
      if (isVoiceOrSupportReq) {
        return {
          requirementId: req.id,
          requirement: req.requirement,
          category: req.category,
          priority: req.priority,
          status: "UNVERIFIED",
          evidenceIds: [],
          ...(transferableEvidence.length > 0
            ? {
                transferableBridge:
                  "US client remote collaboration & troubleshooting exposure is transferable context, not direct inbound voice BPO call handling.",
              }
            : {}),
          explanation:
            "No verified inbound voice BPO / call-center employment duration in Career Profile. Technical internships or freelance projects do not count as BPO experience.",
        };
      }
      return {
        requirementId: req.id,
        requirement: req.requirement,
        category: req.category,
        priority: req.priority,
        status:
          expReport.totalProfessionalMonths > 0 && !domainsClearlyMismatch(targetDomain, expReport.detectedCandidateDomain, 0)
            ? "PARTIAL_MATCH"
            : "UNVERIFIED",
        evidenceIds: [],
        explanation: `Requires ${req.minimumYears}+ years of relevant experience; verified relevant domain employment is ${verifiedYears} years.`,
      };
    }
  }

  // 3. Equipment & Availability (must NEVER be assumed)
  if (req.category === "equipment" || req.category === "availability") {
    return {
      requirementId: req.id,
      requirement: req.requirement,
      category: req.category,
      priority: req.priority,
      status: "UNVERIFIED",
      evidenceIds: [],
      explanation:
        "Logistics, personal equipment, and shift availability are never inferred from resumes and require confirmation.",
    };
  }

  // 4. Language check (for spoken English in Voice BPO vs general language presence)
  if (req.category === "language") {
    const langEv = evidencePool.filter((e) => e.sourceSection === "languages");
    const hasEnglish = langEv.some((e) => /\benglish\b/i.test(buildEvidenceText(e)));
    const isVoiceTarget = /voice|bpo|support/i.test(targetDomain);
    if (hasEnglish && !isVoiceTarget) {
      return {
        requirementId: req.id,
        requirement: req.requirement,
        category: req.category,
        priority: req.priority,
        status: "DIRECT_MATCH",
        evidenceIds: langEv.map((e) => e.id),
        explanation: "Listed in candidate Languages section.",
      };
    }
    if (hasEnglish) {
      return {
        requirementId: req.id,
        requirement: req.requirement,
        category: req.category,
        priority: req.priority,
        status: "PARTIAL_MATCH",
        evidenceIds: langEv.map((e) => e.id),
        explanation:
          "English is listed in Career Profile; client-facing spoken call quality cannot be verified without confirmation.",
      };
    }
    return {
      requirementId: req.id,
      requirement: req.requirement,
      category: req.category,
      priority: req.priority,
      status: "UNVERIFIED",
      evidenceIds: [],
      explanation: "Required language proficiency is not verified in Career Profile.",
    };
  }

  // 5. Responsibilities & Skills matching (preserving domain distinction!)
  const reqTokens = significantTokens(req.requirement);
  if (reqTokens.length === 0) {
    return {
      requirementId: req.id,
      requirement: req.requirement,
      category: req.category,
      priority: req.priority,
      status: "UNVERIFIED",
      evidenceIds: [],
      explanation: "No specific verifiable tokens extracted.",
    };
  }

  const isCallHandlingReq =
    /\b(?:inbound\s+calls?|call\s+quality|csat|customer\s+satisfaction\s+scores?|telephonic)\b/i.test(
      reqLower
    );

  const scoredEvidence: Array<{ id: string; hits: number; ratio: number; ev: CareerEvidence }> = [];
  for (const ev of evidencePool) {
    const evText = buildEvidenceText(ev);
    let hits = 0;
    for (const tok of reqTokens) {
      if (evidenceContainsToken(evText, tok)) hits += 1;
    }
    if (hits > 0) {
      scoredEvidence.push({
        id: ev.id,
        hits,
        ratio: hits / reqTokens.length,
        ev,
      });
    }
  }
  scoredEvidence.sort((a, b) => b.ratio - a.ratio || b.hits - a.hits);

  if (isCallHandlingReq) {
    const directVoiceEvidence = scoredEvidence.filter(({ ev }) =>
      /\b(?:inbound\s+call|outbound\s+call|call\s+center|voice\s+bpo|csat|customer\s+satisfaction|call\s+quality)\b/i.test(
        buildEvidenceText(ev)
      )
    );
    if (directVoiceEvidence.length > 0) {
      return {
        requirementId: req.id,
        requirement: req.requirement,
        category: req.category,
        priority: req.priority,
        status: "DIRECT_MATCH",
        evidenceIds: directVoiceEvidence.map((d) => d.id),
        explanation: "Direct evidence of call handling or CSAT metrics found.",
      };
    }

    const clientSupportBridge = evidencePool.filter((ev) =>
      /\b(?:us|client|troubleshooting|resolved|resolution|records|sop|runbook|update)\b/i.test(
        buildEvidenceText(ev)
      )
    );
    if (clientSupportBridge.length > 0 && /\b(?:us clients?|resolutions?|records|sop|operating procedures)\b/i.test(reqLower)) {
      return {
        requirementId: req.id,
        requirement: req.requirement,
        category: req.category,
        priority: req.priority,
        status: "TRANSFERABLE",
        evidenceIds: clientSupportBridge.map((e) => e.id),
        transferableBridge:
          "Remote US client issue troubleshooting, structured record updates, and SOP documentation transfer partially, without proving voice call handling.",
        explanation:
          "Transferable US client troubleshooting/documentation found, but inbound voice call handling & CSAT targets are unverified.",
      };
    }

    return {
      requirementId: req.id,
      requirement: req.requirement,
      category: req.category,
      priority: req.priority,
      status: "UNVERIFIED",
      evidenceIds: [],
      explanation: "No verified inbound call handling or CSAT track record in profile.",
    };
  }

  // SOP / Record updates / Issue resolution / Technical troubleshooting / Work from anywhere in India
  if (req.category === "location" && /\bindia\b/i.test(reqLower)) {
    const indiaMatch = evidencePool.some((e) =>
      /\b(?:india|bengaluru|bangalore|mumbai|delhi|hyderabad|kolkata|pune|chennai)\b/i.test(
        buildEvidenceText(e)
      )
    );
    if (indiaMatch || /\bindia\b/i.test(evidencePool.map((e) => e.statement).join(" "))) {
      return {
        requirementId: req.id,
        requirement: req.requirement,
        category: req.category,
        priority: req.priority,
        status: "DIRECT_MATCH",
        evidenceIds: evidencePool.slice(0, 1).map((e) => e.id),
        explanation: "Location compatibility aligns with role location criteria.",
      };
    }
  }

  if (req.category === "certification") {
    const certEvidence = evidencePool.filter(
      (ev) =>
        ev.sourceSection === "certifications" ||
        /\b(?:license|licensed|certified|certification|rn\b|cpa\b|bsn\b)\b/i.test(
          buildEvidenceText(ev)
        )
    );
    const certMatched = certEvidence.filter((ev) => {
      const text = buildEvidenceText(ev);
      return reqTokens.some((tok) => tok.length >= 2 && text.includes(tok));
    });
    if (certMatched.length > 0) {
      return {
        requirementId: req.id,
        requirement: req.requirement,
        category: req.category,
        priority: req.priority,
        status: "DIRECT_MATCH",
        evidenceIds: certMatched.map((e) => e.id),
        explanation: `Matched credential in ${certMatched.map((e) => `"${e.title}"`).join(", ")}.`,
      };
    }
    return {
      requirementId: req.id,
      requirement: req.requirement,
      category: req.category,
      priority: req.priority,
      status: "UNVERIFIED",
      evidenceIds: [],
      explanation: "Required certification or license is not verified in Career Profile.",
    };
  }

  if (req.category === "technical_skill") {
    const poolText = evidencePool.map(buildEvidenceText).join(" ");
    const reqSkills = jobAnalysis.mandatorySkills.filter((skill) =>
      reqLower.includes(skill.toLowerCase())
    );
    const skillTargets =
      reqSkills.length > 0 ? reqSkills.map((s) => s.toLowerCase()) : reqTokens;
    const matchedTargets = skillTargets.filter((target) => {
      if (poolText.includes(target)) return true;
      const stem = target.replace(/s$/, "");
      return stem.length >= 3 && poolText.includes(stem);
    });
    if (matchedTargets.length === 0) {
      const familyTransfer = matchSkillFamilyTransfer(req, evidencePool);
      if (familyTransfer) {
        return familyTransfer;
      }
      return {
        requirementId: req.id,
        requirement: req.requirement,
        category: req.category,
        priority: req.priority,
        status: "UNVERIFIED",
        evidenceIds: [],
        explanation: "Required technical skills are not listed in Career Profile.",
      };
    }
    const coverageRatio = matchedTargets.length / skillTargets.length;
    return {
      requirementId: req.id,
      requirement: req.requirement,
      category: req.category,
      priority: req.priority,
      status: coverageRatio >= 0.85 ? "DIRECT_MATCH" : "PARTIAL_MATCH",
      evidenceIds: scoredEvidence.slice(0, 3).map((d) => d.id),
      explanation:
        coverageRatio >= 0.85
          ? `Verified technical skills across Career Profile (${matchedTargets.length}/${skillTargets.length}).`
          : `Matched ${matchedTargets.length} of ${skillTargets.length} required technical skills; missing skills remain unverified.`,
    };
  }

  const best = scoredEvidence[0];
  const reqNamedSkills = jobAnalysis.mandatorySkills.filter((skill) =>
    reqLower.includes(skill.toLowerCase())
  );
  const poolTextAll = evidencePool.map(buildEvidenceText).join(" ");
  const missingNamedSkill = reqNamedSkills.find(
    (skill) => !evidenceContainsToken(poolTextAll, skill.toLowerCase())
  );

  if (
    best &&
    !missingNamedSkill &&
    (best.ratio >= 0.55 || (reqTokens.length <= 3 && best.hits >= 2))
  ) {
    return {
      requirementId: req.id,
      requirement: req.requirement,
      category: req.category,
      priority: req.priority,
      status: "DIRECT_MATCH",
      evidenceIds: scoredEvidence.slice(0, 3).map((d) => d.id),
      explanation: `Matched evidence in ${scoredEvidence
        .slice(0, 2)
        .map((d) => `"${d.ev.title}"`)
        .join(", ")}.`,
    };
  }

  if (best && (best.hits >= 2 || best.ratio >= 0.4)) {
    return {
      requirementId: req.id,
      requirement: req.requirement,
      category: req.category,
      priority: req.priority,
      status: "PARTIAL_MATCH",
      evidenceIds: scoredEvidence.slice(0, 3).map((d) => d.id),
      explanation: missingNamedSkill
        ? `Partial match in "${best.ev.title}"; "${missingNamedSkill}" remains unverified.`
        : `Partial match in "${best.ev.title}".`,
    };
  }

  if (best && best.hits >= 1) {
    return {
      requirementId: req.id,
      requirement: req.requirement,
      category: req.category,
      priority: req.priority,
      status: "TRANSFERABLE",
      evidenceIds: scoredEvidence.slice(0, 2).map((d) => d.id),
      transferableBridge: `Related signal found in "${best.ev.title}".`,
      explanation: `Partial or transferable overlap with "${best.ev.title}".`,
    };
  }

  // Fallback check: non-call-center client communication / SOP / record management
  if (/\b(?:records|sop|standard operating|resolutions?|client|support)\b/i.test(reqLower)) {
    const opsBridge = evidencePool.filter((e) =>
      /\b(?:client|record|sop|runbook|troubleshoot|resolved|issues|documentation)\b/i.test(
        buildEvidenceText(e)
      )
    );
    if (opsBridge.length > 0) {
      return {
        requirementId: req.id,
        requirement: req.requirement,
        category: req.category,
        priority: req.priority,
        status: "TRANSFERABLE",
        evidenceIds: opsBridge.map((e) => e.id),
        transferableBridge:
          "Software/automation client support, SOP documentation, and issue tracking demonstrate transferable operational habits.",
        explanation:
          "Related technical/freelance client documentation exists; BPO-specific workflow remains unverified.",
      };
    }
  }

  const familyTransfer = matchSkillFamilyTransfer(req, evidencePool);
  if (familyTransfer) {
    return familyTransfer;
  }

  return {
    requirementId: req.id,
    requirement: req.requirement,
    category: req.category,
    priority: req.priority,
    status: "UNVERIFIED",
    evidenceIds: [],
    explanation: "No supporting evidence found in your Career Profile or selected resume.",
  };
}

export function matchRequirementsToEvidence(params: {
  jobAnalysis: JobAnalysis;
  evidencePool: CareerEvidence[];
  experienceReport: ExperienceCalculationReport;
  followUpAnswers?: FollowUpAnswer[];
}): RequirementEvidenceMatch[] {
  const { jobAnalysis, evidencePool, experienceReport, followUpAnswers = [] } = params;
  const answerMap = new Map<string, FollowUpAnswer>();
  for (const ans of followUpAnswers) {
    answerMap.set(ans.requirementId, ans);
  }
  const targetDomain = jobAnalysis.department ?? jobAnalysis.industry ?? "";

  return jobAnalysis.requirements.map((req) =>
    matchSingleRequirement(req, evidencePool, experienceReport, targetDomain, answerMap, jobAnalysis)
  );
}

function domainBucket(domain: string): string {
  const d = domain.toLowerCase();
  if (/\b(?:general|unspecified|hybrid)\b/.test(d)) return "general";
  if (/\b(?:voice|bpo|customer support)\b/.test(d)) return "bpo";
  if (/\b(?:healthcare|clinical|nursing|nurse)\b/.test(d)) return "clinical";
  if (/\b(?:accounting|finance|audit|cpa)\b/.test(d)) return "finance";
  if (/\b(?:logistics|freight|supply chain|dispatch)\b/.test(d)) return "logistics";
  if (/\b(?:mechanical|cad|solidworks|manufacturing)\b/.test(d)) return "mechanical";
  if (/\b(?:cyber|cybersecurity|security|soc|siem)\b/.test(d)) return "security";
  if (/\b(?:data|analytics|analyst)\b/.test(d)) return "data";
  if (/\b(?:product management|product manager|product)\b/.test(d)) return "product";
  if (/\b(?:ai|artificial intelligence|machine learning|research|ml)\b/.test(d)) return "ai";
  if (/\b(?:software|backend|frontend|mobile|android|devops|cloud|platform)\b/.test(d)) return "software";
  return d;
}

export function domainsClearlyMismatch(
  targetDomain: string,
  candidateDomain: string,
  directOrPartialMandatoryCount: number
): boolean {
  const tb = domainBucket(targetDomain);
  const cb = domainBucket(candidateDomain);
  if (tb === "general") return false;
  if (cb === "general") {
    return (
      directOrPartialMandatoryCount === 0 &&
      (tb === "bpo" ||
        tb === "clinical" ||
        tb === "finance" ||
        tb === "logistics" ||
        tb === "mechanical" ||
        tb === "security" ||
        tb === "software" ||
        tb === "ai" ||
        tb === "data")
    );
  }
  if (tb === cb) return false;

  // Closely related software/tech adjacent tracks are NOT a hard domain mismatch
  const techSet = new Set(["software", "ai", "data", "security", "product"]);
  if (techSet.has(tb) && techSet.has(cb)) return false;

  return true;
}

export function classifyTailoringStrategy(params: {
  jobAnalysis: JobAnalysis;
  matches: RequirementEvidenceMatch[];
  experienceReport: ExperienceCalculationReport;
  evidencePool: CareerEvidence[];
}): {
  strategy: TailoringStrategy;
  compatibilityWarning: CompatibilityWarning;
} {
  const { jobAnalysis, matches, experienceReport, evidencePool } = params;
  const targetDomain =
    jobAnalysis.department ?? jobAnalysis.jobFamily ?? jobAnalysis.industry ?? "General Role";
  const candidateDomain = experienceReport.detectedCandidateDomain;

  if (evidencePool.length === 0 || matches.length === 0) {
    return {
      strategy: "unknown",
      compatibilityWarning: {
        visible: true,
        severity: "info",
        title: "More details needed for accurate tailoring",
        message:
          "Your career profile or job listing does not contain enough structured requirements/evidence yet to classify a domain match confidently.",
        targetDomain,
        candidateDomain,
        missingMandatoryRequirements: [],
        transferableHighlights: [],
        recommendedActions: ["add_experience", "continue_transferable", "cancel"],
      },
    };
  }

  const mandatory = matches.filter((m) => m.priority === "mandatory");
  const missingMandatory = mandatory.filter(
    (m) => m.status === "UNVERIFIED" || m.status === "CONFIRMED_MISSING"
  );
  const directMandatory = mandatory.filter((m) => m.status === "DIRECT_MATCH");
  const transferable = matches.filter((m) => m.status === "TRANSFERABLE");

  const minYearsReq = jobAnalysis.minimumYears ?? 0;
  const verifiedProfYears = experienceReport.totalProfessionalMonths / 12;
  const majorExperienceGap =
    minYearsReq >= 2 &&
    experienceReport.domainSpecificMonths / 12 < minYearsReq * 0.5 &&
    verifiedProfYears < minYearsReq;

  const partialMandatory = mandatory.filter((m) => m.status === "PARTIAL_MATCH");
  const anyPartial = matches.filter((m) => m.status === "PARTIAL_MATCH");
  const isTargetBpo = /voice|bpo|inbound/i.test(targetDomain);
  const isInternshipRole =
    jobAnalysis.seniority === "Internship" && experienceReport.isStudentOrFresherLikely;

  const hardDomainMismatch = domainsClearlyMismatch(
    targetDomain,
    candidateDomain,
    directMandatory.length
  );
  const tLower = targetDomain.toLowerCase();
  const cLower = candidateDomain.toLowerCase();
  const adjacentDomain =
    (tLower.includes("product management") && (cLower.includes("software") || /\bai\b/.test(cLower))) ||
    (tLower.includes("data") && (cLower.includes("software") || /\bai\b/.test(cLower))) ||
    (!isInternshipRole && tLower.includes("software") && /\bai\b/.test(cLower)) ||
    (/\bai\b/.test(tLower) && cLower.includes("software") && jobAnalysis.mandatorySkills.length > 0 && directMandatory.length < mandatory.length * 0.45);

  const criticalExperienceMismatch =
    majorExperienceGap &&
    ((minYearsReq >= 3 && verifiedProfYears < minYearsReq * 0.4) ||
      directMandatory.length <= Math.floor(mandatory.length * 0.3));

  const unclearRatio =
    matches.filter((m) => m.priority === "unclear").length / Math.max(1, matches.length);
  if (
    targetDomain === "General Role" &&
    !isInternshipRole &&
    jobAnalysis.mandatorySkills.length === 0 &&
    jobAnalysis.certificationRequirements.length === 0 &&
    jobAnalysis.minimumYears === null &&
    unclearRatio >= 0.5
  ) {
    return {
      strategy: "unknown",
      compatibilityWarning: {
        visible: true,
        severity: "info",
        title: "More details needed for accurate tailoring",
        message:
          "This job description lacks explicit technical, experience, or domain requirements to assess alignment confidently.",
        targetDomain,
        candidateDomain,
        missingMandatoryRequirements: [],
        transferableHighlights: [],
        recommendedActions: ["add_experience", "continue_transferable", "cancel"],
      },
    };
  }

  const zeroDirectStrongMismatch =
    mandatory.length >= 2 &&
    directMandatory.length === 0 &&
    partialMandatory.length === 0 &&
    missingMandatory.length >= Math.ceil(mandatory.length * 0.6);

  let strategy: TailoringStrategy;
  if (hardDomainMismatch || criticalExperienceMismatch || zeroDirectStrongMismatch) {
    strategy = "mismatch";
  } else if (
    isInternshipRole &&
    (directMandatory.length > 0 || partialMandatory.length > 0 || matches.some((m) => m.status === "DIRECT_MATCH" || m.status === "PARTIAL_MATCH"))
  ) {
    strategy = "direct";
  } else if (
    mandatory.length > 0 &&
    missingMandatory.length > mandatory.length / 2 &&
    matches.some((m) => m.status === "DIRECT_MATCH")
  ) {
    // A matching title or tool cannot establish most required qualifications.
    strategy = "transferable";
  } else if (adjacentDomain || (transferable.length >= 2 && directMandatory.length < mandatory.length * 0.65)) {
    strategy = "transferable";
  } else if (
    directMandatory.length >= Math.max(1, Math.ceil(mandatory.length * 0.45)) ||
    (!hardDomainMismatch && matches.some((m) => m.status === "DIRECT_MATCH"))
  ) {
    strategy = "direct";
  } else {
    strategy =
      transferable.length >= 2 || partialMandatory.length > 0 || anyPartial.length > 0
        ? "transferable"
        : "mismatch";
  }

  const isGenericToolReq = (req: string) =>
    /^(?:(?:advanced|basic|working|strong|good)\s+)?(?:git|excel)(?:\s+(?:version control|workflows?|reporting|spreadsheets?|skills?|required))+[.]?$/i.test(
      req.trim()
    ) || /^(?:git|excel)(?: required)?[.]?$/i.test(req.trim());
  const specific = mandatory.filter((m) => !isGenericToolReq(m.requirement));
  const adjacent = specific.some((m) => m.status === "TRANSFERABLE" && !!m.transferableBridge);
  const hasCore = specific.some((m) => m.status === "DIRECT_MATCH");
  const grouped = jobAnalysis.requirements.some((r) => r.alternatives);
  const targetBucket = domainBucket(targetDomain);
  const techGeneralBridge =
    domainBucket(candidateDomain) === "general" &&
    new Set(["software", "ai", "data", "security", "product"]).has(targetBucket);
  const zeroProfMissingMajority =
    minYearsReq >= 1 &&
    experienceReport.totalProfessionalMonths === 0 &&
    mandatory.length >= 2 &&
    missingMandatory.length > mandatory.length / 2;

  if (zeroProfMissingMajority && !isInternshipRole) {
    strategy = "mismatch";
  } else if (
    adjacent &&
    !hasCore &&
    !criticalExperienceMismatch &&
    !zeroDirectStrongMismatch &&
    missingMandatory.length <= mandatory.length / 2 &&
    (!hardDomainMismatch || techGeneralBridge)
  ) {
    strategy = "transferable";
  } else if (
    grouped &&
    hasCore &&
    !criticalExperienceMismatch &&
    !hardDomainMismatch &&
    missingMandatory.length <= mandatory.length / 2
  ) {
    strategy = "direct";
  }
  const belowMinYearsWithNoDirect =
    minYearsReq >= 1 &&
    experienceReport.domainSpecificMonths / 12 < minYearsReq &&
    directMandatory.length === 0;
  if (
    strategy === "direct" &&
    mandatory.length > 0 &&
    !hasCore &&
    !isInternshipRole &&
    (missingMandatory.length > 0 || majorExperienceGap || belowMinYearsWithNoDirect)
  ) {
    strategy = "transferable";
  }
  if (jobAnalysis.contradictions.length && strategy === "direct") {
    strategy = "transferable";
  }
  if (
    strategy === "direct" &&
    majorExperienceGap &&
    !hardDomainMismatch &&
    partialMandatory.length &&
    !isTargetBpo
  ) {
    strategy = "transferable";
  }

  const transferableHighlights = transferable
    .map((m) => m.transferableBridge ?? m.explanation)
    .slice(0, 3);
  const missingMandatoryList = missingMandatory
    .map((m) => m.requirement)
    .slice(0, 6);

  if (strategy === "mismatch") {
    const specificPhrase = isTargetBpo
      ? "Your profile does not currently demonstrate the required US inbound voice experience. You can add relevant experience or continue with a resume focused on transferable skills."
      : `Your profile (${candidateDomain}) does not currently verify mandatory qualifications for ${targetDomain}. You can add genuine missing experience or continue with an honest transferable-skills resume.`;
    return {
      strategy,
      compatibilityWarning: {
        visible: true,
        severity: "critical",
        title: `Domain & Qualification Mismatch (${targetDomain})`,
        message: specificPhrase,
        targetDomain,
        candidateDomain,
        missingMandatoryRequirements: missingMandatoryList,
        transferableHighlights,
        recommendedActions: ["add_experience", "continue_transferable", "cancel"],
      },
    };
  }

  if (strategy === "transferable") {
    return {
      strategy,
      compatibilityWarning: {
        visible: true,
        severity: "warning",
        title: `Transferable-Skills Alignment (${targetDomain})`,
        message:
          "Your background brings adjacent experience rather than an exact role history. Resume Buddy will highlight genuine transferable strengths without inventing missing titles or credentials.",
        targetDomain,
        candidateDomain,
        missingMandatoryRequirements: missingMandatoryList,
        transferableHighlights,
        recommendedActions: ["add_experience", "continue_transferable", "cancel"],
      },
    };
  }

  return {
    strategy,
    compatibilityWarning: {
      visible: missingMandatoryList.length > 0 && majorExperienceGap,
      severity: missingMandatoryList.length > 0 && majorExperienceGap ? "warning" : "none",
      title:
        missingMandatoryList.length > 0 && majorExperienceGap
          ? "Experience threshold note"
          : "Strong domain alignment",
      message:
        missingMandatoryList.length > 0 && majorExperienceGap
          ? "Core domain matches, though required years of experience or specific credentials are unverified."
          : "Candidate profile aligns directly with the target role.",
      targetDomain,
      candidateDomain,
      missingMandatoryRequirements: missingMandatoryList,
      transferableHighlights,
      recommendedActions: ["add_experience", "continue_transferable", "cancel"],
    },
  };
}

function labelByRatio(
  ratio: number,
  hasData: boolean,
  mandatoryGap = false
): EligibilityDimensionLabel {
  if (!hasData) return "Insufficient information";
  if (mandatoryGap && ratio < 0.6) return "Mandatory requirement missing";
  if (ratio >= 0.78) return "Strong evidence";
  if (ratio >= 0.4) return "Partial evidence";
  return mandatoryGap ? "Mandatory requirement missing" : "Needs confirmation";
}

export function buildEligibilityAnalysis(params: {
  content: TailoredResumeContent;
  templateId: ResumeTemplateId;
  jobAnalysis: JobAnalysis;
  matches: RequirementEvidenceMatch[];
  experienceReport: ExperienceCalculationReport;
  evidencePool: CareerEvidence[];
  strategy: TailoringStrategy;
}): EligibilityAnalysis {
  const {
    content,
    templateId,
    jobAnalysis,
    matches,
    experienceReport,
    evidencePool,
    strategy,
  } = params;

  const mandatory = matches.filter((m) => m.priority === "mandatory");
  const preferred = matches.filter((m) => m.priority === "preferred");
  const manMet = mandatory.filter((m) => m.status === "DIRECT_MATCH").length;
  const manPartial = mandatory.filter(
    (m) => m.status === "PARTIAL_MATCH" || m.status === "TRANSFERABLE"
  ).length;
  const manMissing = mandatory.filter(
    (m) => m.status === "UNVERIFIED" || m.status === "CONFIRMED_MISSING"
  ).length;

  const prefMet = preferred.filter((m) => m.status === "DIRECT_MATCH").length;
  const prefPartial = preferred.filter(
    (m) => m.status === "PARTIAL_MATCH" || m.status === "TRANSFERABLE"
  ).length;

  const targetDomain =
    jobAnalysis.department ?? jobAnalysis.jobFamily ?? jobAnalysis.industry ?? "General Role";
  const verifiedDomainYears =
    Math.round((experienceReport.domainSpecificMonths / 12) * 10) / 10;

  const atsReport = analyzeResume(
    content,
    templateId,
    jobAnalysis.normalizedText
  );

  const bulletTexts = [
    ...(content.summary ? [content.summary] : []),
    ...content.experience.flatMap((e) => e.bullets),
    ...content.projects.flatMap((p) => p.bullets),
  ].filter(Boolean);
  const longParagraphCount = bulletTexts.filter(
    (t) => t.split(/\s+/).length > 34
  ).length;

  const expLabel: EligibilityDimensionLabel =
    jobAnalysis.minimumYears === null
      ? experienceReport.totalElapsedMonths > 0
        ? "Strong evidence"
        : "Needs confirmation"
      : verifiedDomainYears >= jobAnalysis.minimumYears
        ? "Strong evidence"
        : verifiedDomainYears > 0 || experienceReport.totalElapsedMonths > 0
          ? strategy === "mismatch"
            ? "Mandatory requirement missing"
            : "Partial evidence"
          : "Mandatory requirement missing";

  const manRatio = mandatory.length > 0 ? (manMet + manPartial * 0.4) / mandatory.length : 0;

  return {
    assessment: {
      tailoringStrategy: strategy==='unknown'?'insufficient_information':strategy,
      eligibilityStatus: jobAnalysis.contradictions.length?'conflicting_requirements':
        mandatory.some(m=>m.status==='CONFIRMED_MISSING')?'confirmed_requirement_missing':
        mandatory.length && manMet===mandatory.length?'supported':
        manMet || mandatory.some(m=>m.status==='PARTIAL_MATCH')?'partially_supported':'needs_confirmation',
      direct:matches.filter(m=>m.status==='DIRECT_MATCH').map(m=>m.requirement),
      transferable:matches.filter(m=>m.status==='TRANSFERABLE').map(m=>m.requirement),
      unverified:matches.filter(m=>['PARTIAL_MATCH','TRANSFERABLE','UNVERIFIED'].includes(m.status)).map(m=>m.requirement),
      contradictions:jobAnalysis.contradictions,
      confidence:!mandatory.length || jobAnalysis.contradictions.length?'low':manMet===mandatory.length?'high':manMet||manPartial?'medium':'low',
    },
    mandatoryCoverage: {
      met: manMet,
      partial: manPartial,
      missingOrUnverified: manMissing,
      total: mandatory.length,
      label: labelByRatio(manRatio, mandatory.length > 0, manMissing > 0),
      detail:
        mandatory.length > 0
          ? `${manMet} direct, ${manPartial} partial/transferable, ${manMissing} missing or unverified out of ${mandatory.length} mandatory requirements.`
          : "No explicit mandatory requirements extracted.",
    },
    preferredCoverage: {
      met: prefMet,
      partial: prefPartial,
      total: preferred.length,
      label:
        preferred.length === 0
          ? "Insufficient information"
          : labelByRatio((prefMet + prefPartial * 0.5) / preferred.length, true),
      detail:
        preferred.length > 0
          ? `${prefMet} met and ${prefPartial} partial out of ${preferred.length} preferred qualifications.`
          : "No separate preferred section listed.",
    },
    relevantExperience: {
      verifiedYears: verifiedDomainYears,
      requiredMinYears: jobAnalysis.minimumYears,
      label: expLabel,
      detail: `Verified ${verifiedDomainYears} yrs domain-specific (${Math.round((experienceReport.totalProfessionalMonths / 12) * 10) / 10} yrs full-time, ${Math.round((experienceReport.internshipMonths / 12) * 10) / 10} yrs internship, ${Math.round((experienceReport.freelanceMonths / 12) * 10) / 10} yrs freelance).`,
    },
    domainCompatibility: {
      strategy,
      targetDomain,
      candidateDomain: experienceReport.detectedCandidateDomain,
      label:
        strategy === "direct"
          ? "Strong evidence"
          : strategy === "transferable"
            ? "Partial evidence"
            : strategy === "mismatch"
              ? "Mandatory requirement missing"
              : "Insufficient information",
      detail:
        strategy === "mismatch"
          ? `Candidate domain (${experienceReport.detectedCandidateDomain}) differs from target domain (${targetDomain}).`
          : strategy === "transferable"
            ? `Transferable strengths exist between ${experienceReport.detectedCandidateDomain} and ${targetDomain}.`
            : `Strong alignment between ${experienceReport.detectedCandidateDomain} and ${targetDomain}.`,
    },
    evidenceStrength: {
      verifiedEvidenceCount: evidencePool.length,
      transferableCount: matches.filter((m) => m.status === "TRANSFERABLE").length,
      label:
        evidencePool.length >= 4
          ? manMissing > 0
            ? "Partial evidence"
            : "Strong evidence"
          : "Needs confirmation",
      detail: `${evidencePool.length} verified evidence entries inspected across Career Profile and resume.`,
    },
    keywordCoverage: {
      matched: atsReport.matched,
      missing: atsReport.missing,
      label: labelByRatio(
        atsReport.matched.length /
          Math.max(1, atsReport.matched.length + atsReport.missing.length),
        atsReport.hasJob
      ),
      detail: `${atsReport.matched.length} JD terms verified in resume; ${atsReport.missing.length} terms absent (only add true experience).`,
    },
    resumeReadability: {
      longParagraphCount,
      totalParagraphCount: bulletTexts.length,
      label: longParagraphCount <= 2 ? "Strong evidence" : "Partial evidence",
      detail:
        longParagraphCount === 0
          ? "Concise bullet density across all sections."
          : `${longParagraphCount} bullets/summary lines exceed 34 words and can be tightened.`,
    },
    documentFormatting: {
      score: atsReport.documentCompatibility.estimatedCompatibility,
      label:
        atsReport.documentCompatibility.estimatedCompatibility >= 85
          ? "Strong evidence"
          : "Needs confirmation",
      detail: atsReport.documentCompatibility.explanation,
    },
    informationCompleteness: {
      label:
        experienceReport.hasIncompleteDates || manMissing > 0
          ? "Needs confirmation"
          : "Strong evidence",
      detail: experienceReport.hasIncompleteDates
        ? "Some entry dates or mandatory role details remain unverified and need confirmation."
        : "Dates and profile sections are structured clearly.",
    },
    advisoryDisclaimer:
      "Eligibility dimensions reflect verified evidence only—not hiring guarantees or employer ATS acceptance rates. Mandatory requirement gaps are never hidden by keyword overlap.",
  };
}
