import {proposalSchema,proposalGeminiSchema,reviewChanges} from '@/lib/ai/proposals'
import {
  buildSafeTailoringDiagnostics,
  createCorrelationId,
  emitDevTailoringDiagnostic,
} from "@/features/tailoring/diagnostics";
import {
  TAILORING_ENGINE_VERSION,
  type CareerEvidence,
  type CompatibilityWarning,
  type EligibilityAnalysis,
  type ExperienceCalculationReport,
  type FollowUpAnswer,
  type FollowUpQuestion,
  type JobAnalysis,
  type RequirementEvidenceMatch,
  type TailoringChange,
  type TailoringDiagnostics,
  type TailoringResponseBundle,
  type TailoringSnapshotMetadata,
  type TailoringStrategy,
} from "@/features/tailoring/schemas";
import { buildCareerEvidencePool } from "@/features/tailoring/services/evidenceBuilder";
import {
  buildEligibilityAnalysis,
  classifyTailoringStrategy,
  matchRequirementsToEvidence,
} from "@/features/tailoring/services/evidenceMatcher";
import { calculateExperienceMetrics } from "@/features/tailoring/services/experienceEngine";
import { analyzeJobDescriptionDeterministic } from "@/features/tailoring/services/jobIntelligence";
import { evaluateMeaningfulChanges } from "@/features/tailoring/services/meaningfulChange";
import { generateFollowUpQuestions } from "@/features/tailoring/services/questionEngine";
import { optimizeSkillsAndEntryOrdering } from "@/features/tailoring/services/skillAndBudgetOptimizer";
import { jobAnalysisGeminiSchema } from "@/lib/ai/gemini-schemas";
import { appearsInSource } from "@/lib/ai/grounding";
import { buildJobAnalysisPrompts, buildTailoringPrompts } from "@/lib/ai/prompts";
import {
  AIExecutionError,
  AIProviderConfigError,
  generateStructuredJson,
} from "@/lib/ai/provider";
import {
  JobAnalysisAIEnrichmentSchema,

} from "@/lib/ai/schemas";
import { enforceGroundedTailoring } from "@/lib/ai/verify-tailoring";
import { analyzeResume } from "@/lib/resume/analysis";
import { syncContentFitMode } from "@/lib/supabase/spacing-fallback";
import type {
  DiffItem,
  MasterBankItem,
  Profile,
  ResumeTemplateId,
  SpacingMode,
  TailoredResumeContent,
} from "@/types/resume";

export interface AnalyzeTailoringInput {
  profile: Profile;
  careerProfileItems: MasterBankItem[];
  baseContent?: TailoredResumeContent | null;
  sourceResumeId?: string | null;
  sourceResumeVersion?: number | null;
  jobDescription: string;
  companyName?: string;
  roleTitle?: string;
  templateId?: ResumeTemplateId;
  followUpAnswers?: FollowUpAnswer[];
  useAi?: boolean;
  excludedEntryIds?: string[];
}

export interface AnalyzeTailoringResult {
  jobAnalysis: JobAnalysis;
  evidenceMatches: RequirementEvidenceMatch[];
  experienceReport: ExperienceCalculationReport;
  eligibility: EligibilityAnalysis;
  strategy: TailoringStrategy;
  compatibilityWarning: CompatibilityWarning;
  followUpQuestions: FollowUpQuestion[];
  evidencePool: CareerEvidence[];
  mergedSourceContent: TailoredResumeContent;
  diagnostics?: TailoringDiagnostics;
}

function mergeAiEnrichmentIntoJobAnalysis(
  base: JobAnalysis,
  aiData: {
    jobTitle: string | null;
    companyName?: string | null;
    jobFamily: string | null;
    industry: string | null;
    seniority: string | null;
    requirements: Array<{
      category: JobAnalysis["requirements"][number]["category"];
      priority: JobAnalysis["requirements"][number]["priority"];
      requirement: string;
      sourceText: string;
      minimumYears?: number | null;
      maximumYears?: number | null;
    }>;
    responsibilities: string[];
    contradictions: string[];
    ambiguities: string[];
  }
): JobAnalysis {
  const existingKeys = new Set(
    base.requirements.map((r) => r.requirement.toLowerCase().slice(0, 60))
  );
  const mergedRequirements = [...base.requirements];

  for (const req of aiData.requirements) {
    // Only keep AI requirements whose source span traces back to normalized JD text
    const groundedSpan =
      appearsInSource(base.normalizedText, req.sourceText) ||
      req.sourceText
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => w.length >= 4)
        .some((w) => base.normalizedText.toLowerCase().includes(w));
    if (!groundedSpan) continue;

    const key = req.requirement.toLowerCase().slice(0, 60);
    if (existingKeys.has(key)) continue;
    existingKeys.add(key);

    mergedRequirements.push({
      id: `req-${mergedRequirements.length + 1}`,
      category: req.category,
      priority: req.priority,
      requirement: req.requirement,
      sourceText: req.sourceText,
      ...(req.minimumYears != null ? { minimumYears: req.minimumYears } : {}),
      ...(req.maximumYears != null ? { maximumYears: req.maximumYears } : {}),
    });
  }

  return {
    ...base,
    jobTitle: base.jobTitle ?? aiData.jobTitle ?? null,
    companyName:
      base.companyName ??
      (aiData.companyName && appearsInSource(base.normalizedText, aiData.companyName)
        ? aiData.companyName
        : null),
    jobFamily: base.jobFamily === "General Role" ? (aiData.jobFamily ?? base.jobFamily) : base.jobFamily,
    industry: base.industry === "General" ? (aiData.industry ?? base.industry) : base.industry,
    seniority: base.seniority ?? aiData.seniority ?? null,
    requirements: mergedRequirements.slice(0, 40),
    responsibilities: [...new Set([...base.responsibilities, ...aiData.responsibilities])].slice(0, 20),
    contradictions: [...new Set([...base.contradictions, ...aiData.contradictions])],
    ambiguities: [...new Set([...base.ambiguities, ...aiData.ambiguities])],
    analysisMode: "ai_enriched",
  };
}

/**
 * Performs complete Step 2 pre-generation Job Intelligence, Experience Calculation,
 * Evidence Matching, Strategy Classification, Eligibility Analysis, and Conditional Follow-Ups.
 */
export async function analyzeTailoringOpportunity(
  input: AnalyzeTailoringInput
): Promise<AnalyzeTailoringResult> {
  const startedAt = Date.now();
  const correlationId = createCorrelationId();
  const templateId = input.templateId ?? "classic";

  let jobAnalysis = analyzeJobDescriptionDeterministic(input.jobDescription, {
    companyName: input.companyName,
    roleTitle: input.roleTitle,
  });

  let aiProviderStatus: TailoringDiagnostics["aiProviderStatus"] = "deterministic_fallback";
  let modelIdentifier: string | null = null;
  let fallbackReason: string | null = null;
  let validationStatus: TailoringDiagnostics["structuredValidationStatus"] = "skipped";
  let aiCallCount = 0;

  if (input.useAi) {
    try {
      aiCallCount += 1;
      const prompts = buildJobAnalysisPrompts(jobAnalysis.normalizedText);
      const aiRes = await generateStructuredJson({
        ...prompts,
        schema: JobAnalysisAIEnrichmentSchema,
        geminiSchema: jobAnalysisGeminiSchema,
        temperature: 0.1,
      });
      jobAnalysis = mergeAiEnrichmentIntoJobAnalysis(jobAnalysis, aiRes.data);
      aiProviderStatus = aiRes.provider;
      modelIdentifier = aiRes.model;
      validationStatus = "valid";
    } catch (err) {
      if (err instanceof AIProviderConfigError) {
        aiProviderStatus = "unavailable";
        fallbackReason = "AI keys unavailable; used deterministic job intelligence engine.";
      } else {
        aiProviderStatus = "deterministic_fallback";
        fallbackReason = "AI JD enrichment fallback to deterministic engine.";
      }
    }
  }

  const { evidence, mergedSourceContent } = buildCareerEvidencePool({
    profile: input.profile,
    careerProfileItems: input.careerProfileItems,
    baseContent: input.baseContent,
    excludedEntryIds: input.excludedEntryIds,
  });

  const experienceReport = calculateExperienceMetrics(evidence, {
    targetDomain: jobAnalysis.department ?? jobAnalysis.industry ?? "",
    summary: mergedSourceContent.summary,
  });

  const evidenceMatches = matchRequirementsToEvidence({
    jobAnalysis,
    evidencePool: evidence,
    experienceReport,
    followUpAnswers: input.followUpAnswers,
  });

  const { strategy, compatibilityWarning } = classifyTailoringStrategy({
    jobAnalysis,
    matches: evidenceMatches,
    experienceReport,
    evidencePool: evidence,
  });

  const eligibility = buildEligibilityAnalysis({
    content: mergedSourceContent,
    templateId,
    jobAnalysis,
    matches: evidenceMatches,
    experienceReport,
    evidencePool: evidence,
    strategy,
  });

  const followUpQuestions = generateFollowUpQuestions({
    jobAnalysis,
    matches: evidenceMatches,
    maxQuestions: 5,
  });

  const diagnostics = buildSafeTailoringDiagnostics({
    correlationId,
    selectedResumeId: input.sourceResumeId ?? null,
    baseResumeVersion: input.sourceResumeVersion ?? null,
    jobDescriptionLength: input.jobDescription.length,
    inputSectionCount: evidence.length,
    selectedEvidenceCount: evidence.length,
    aiProviderStatus,
    modelIdentifier,
    responseDurationMs: Date.now() - startedAt,
    structuredValidationStatus: validationStatus,
    changedSectionCount: 0,
    addedBulletCount: 0,
    removedBulletCount: 0,
    reorderedItemCount: 0,
    rejectedClaimCount: 0,
    fallbackReason,
    databasePersistenceStatus: "not_persisted",
    renderedDocumentVersion: input.sourceResumeVersion ?? null,
    finalPageCount: null,
    tokenUsage: { aiRequestCount: aiCallCount },
  });
  emitDevTailoringDiagnostic(diagnostics);

  return {
    jobAnalysis,
    evidenceMatches,
    experienceReport,
    eligibility,
    strategy,
    compatibilityWarning,
    followUpQuestions,
    evidencePool: evidence,
    mergedSourceContent,
    diagnostics,
  };
}

function estimateContentLineBudget(content: TailoredResumeContent): number {
  const countLines = (text: string, charsPerLine: number) =>
    text.trim() ? Math.max(1, Math.ceil(text.trim().length / charsPerLine)) : 0;

  let lines = 4; // Header
  lines += countLines(content.summary, 78);
  for (const exp of content.experience) {
    lines += 2;
    for (const b of exp.bullets) lines += countLines(b, 72);
  }
  for (const proj of content.projects) {
    lines += 2;
    for (const b of proj.bullets) lines += countLines(b, 72);
  }
  for (const edu of content.education) {
    lines += 2 + edu.bullets.length;
  }
  return lines;
}

export interface RunTailoringGenerationInput {
  profile: Profile;
  careerProfileItems: MasterBankItem[];
  baseContent?: TailoredResumeContent | null;
  sourceResumeId?: string | null;
  sourceResumeVersion?: number | null;
  jobDescription: string;
  companyName?: string;
  roleTitle?: string;
  templateId?: ResumeTemplateId;
  spacingMode?: SpacingMode;
  preserveFormatting?: boolean;
  followUpAnswers?: FollowUpAnswer[];
  excludedEntryIds?: string[];
  regenerateSection?: string;
  preAnalyzed?: AnalyzeTailoringResult;
}

export interface RunTailoringGenerationOutput {
  bundle: TailoringResponseBundle;
  diffItems: DiffItem[];
  persistedContent: TailoredResumeContent;
  effectiveSpacingMode: SpacingMode;
  detectedRole: string | undefined;
  detectedCompany: string | undefined;
  beforeScore: number;
  afterScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  providerUsed: "gemini" | "groq";
  modelUsed: string;
}

/**
 * Generates, validates, audits for factual integrity & meaningful change,
 * and optimizes layout budget for an independent tailored resume draft.
 */
export async function runTailoringGeneration(
  input: RunTailoringGenerationInput
): Promise<RunTailoringGenerationOutput> {
  const startedAt = Date.now();
  const correlationId = createCorrelationId();
  const templateId = input.templateId ?? "classic";

  const analysis =
    input.preAnalyzed ??
    (await analyzeTailoringOpportunity({
      profile: input.profile,
      careerProfileItems: input.careerProfileItems,
      baseContent: input.baseContent,
      sourceResumeId: input.sourceResumeId,
      sourceResumeVersion: input.sourceResumeVersion,
      jobDescription: input.jobDescription,
      companyName: input.companyName,
      roleTitle: input.roleTitle,
      templateId,
      followUpAnswers: input.followUpAnswers,
      useAi: false, // Save AI call budget cleanly so generation runs in 1 primary AI request!
      excludedEntryIds: input.excludedEntryIds,
    }));

  const original = input.baseContent ?? analysis.mergedSourceContent;
  const hidden = new Set(original.layout?.hidden_sections ?? []);
  const excludedSet = new Set(input.excludedEntryIds ?? []);

  // Build visible evidence items map from merged Career Profile + Base Resume
  const itemPool: MasterBankItem[] = [
    ...(hidden.has("experience") ? [] : analysis.mergedSourceContent.experience),
    ...(hidden.has("projects") ? [] : analysis.mergedSourceContent.projects),
    ...(hidden.has("education") ? [] : analysis.mergedSourceContent.education),
    ...(hidden.has("skills") ? [] : analysis.mergedSourceContent.skills),
    ...(hidden.has("certifications") ? [] : analysis.mergedSourceContent.certifications),
    ...(hidden.has("achievements") ? [] : analysis.mergedSourceContent.achievements),
    ...(hidden.has("volunteer") ? [] : (analysis.mergedSourceContent.volunteer ?? [])),
    ...(hidden.has("publications") ? [] : (analysis.mergedSourceContent.publications ?? [])),
  ].filter((item) => item.metadata?.visible !== false && !excludedSet.has(item.id));

  const effectiveProfile: Profile = {
    ...input.profile,
    full_name: original.contact.full_name?.trim() || input.profile.full_name,
    email: original.contact.email?.trim() || input.profile.email,
    phone: original.contact.phone?.trim() || input.profile.phone,
    location: original.contact.location?.trim() || input.profile.location,
    linkedin_url: original.contact.linkedin_url?.trim() || input.profile.linkedin_url,
    github_url: original.contact.github_url?.trim() || input.profile.github_url,
    portfolio_url: original.contact.portfolio_url?.trim() || input.profile.portfolio_url,
    summary: hidden.has("summary") ? "" : original.summary,
    languages: hidden.has("languages") ? [] : original.languages,
  };

  let aiCallCount = 0;

  let latestBundle: TailoringResponseBundle | null = null;
  let latestDiffItems: DiffItem[] = [];
  let latestRejected: Array<{ field: string; proposedText: string; reason: string }> = [];
  let malformedResponseCount = 0;
  let validAiEditCount = 0;
  let appliedAiEditCount = 0;
  let deterministicChangeCount = 0;
  let providerUsed: "gemini" | "groq" = "gemini";
  let modelUsed = "";
  let detectedRole: string | undefined;
  let detectedCompany: string | undefined;
  let effectiveSpacingMode: SpacingMode =
    input.preserveFormatting && input.spacingMode
      ? input.spacingMode
      : input.spacingMode ?? "auto";

  // No automatic retry for a valid empty proposal set.
  {
    const prompts = buildTailoringPrompts({
      companyName: input.companyName,
      roleTitle: input.roleTitle,
      jobDescription: input.jobDescription,
      profile: effectiveProfile,
      items: itemPool,
      templateId,
      preferredSpacingMode: input.spacingMode,
      strategy: analysis.strategy,
      jobAnalysis: analysis.jobAnalysis,
      experienceReport: analysis.experienceReport,
      followUpAnswers: input.followUpAnswers,
      regenerateSection: input.regenerateSection,

    });

    aiCallCount += 1;
    const response = await generateStructuredJson({
      ...prompts,
      schema: proposalSchema,
      geminiSchema: proposalGeminiSchema,
      temperature: 0.2,
    });
    const review = 'changes' in response.data ? reviewChanges(response.data.changes,effectiveProfile,itemPool) : null
    const generated = {...response,data:review?.data ?? (response.data as unknown as import('@/types/resume').TailorAIResponse)}
    providerUsed = generated.provider;
    modelUsed = generated.model;

    const grounded = enforceGroundedTailoring(
      generated.data,
      effectiveProfile,
      itemPool,
      input.spacingMode,
      {
        autoApplyProposals: true,
        preserveEntries:!!review,
        evidencePool: analysis.evidencePool,
        followUpAnswers: input.followUpAnswers,
        baseLayout: original.layout,
      }
    );

    for(const decision of review?.decisions??[]){
      if(decision.status!=='valid' && decision.status!=='no_meaningful_change')
        grounded.rejected_claims.push({field:decision.field,proposedText:decision.proposedText,reason:decision.status})
    }
    const skillAndOrder = optimizeSkillsAndEntryOrdering({
      sourceContent: {
        ...original,
        summary: grounded.tailored_content.summary,
        languages: grounded.tailored_content.languages,
        education: grounded.tailored_content.education,
        volunteer: grounded.tailored_content.volunteer,
        publications: grounded.tailored_content.publications,
      },
      selectedBySection: {
        experience: grounded.tailored_content.experience,
        projects: grounded.tailored_content.projects,
        skills: grounded.tailored_content.skills,
        certifications: grounded.tailored_content.certifications,
        achievements: grounded.tailored_content.achievements,
      },
      aiSkillOrders: generated.data.skill_order,
      jobAnalysis: analysis.jobAnalysis,
      strategy: analysis.strategy,
      excludedIds: excludedSet,
      userId: input.profile.id,
    });

    const proposedContent = skillAndOrder.content;

    // Respect/optimize layout budget without artificially expanding a tight resume
    if (!input.preserveFormatting) {
      const origLines = estimateContentLineBudget(original);
      const nextLines = estimateContentLineBudget(proposedContent);
      if (nextLines > 46 && origLines > 44 && !input.spacingMode) {
        effectiveSpacingMode = "compact";
      }
    }

    const diffAsChanges: TailoringChange[] = grounded.diff_items.map((d) => ({
      id: d.id,
      section: d.section,
      entryId: d.source_item_id,
      bulletIndex: d.bullet_index,
      action: "rewrite",
      originalText: d.original_text,
      proposedText: d.suggested_text,
      editedText: d.edited_text ?? null,
      matchedKeywords: d.matched_keywords,
      evidenceIds: d.source_item_id ? [`ev-${d.source_item_id}#${d.bullet_index}`] : ["ev-summary"],
      requirementIds: [],
      reason: d.rationale,
      status: d.status,
    }));

    const allChanges = [...diffAsChanges, ...skillAndOrder.changes];

    const meaningful = evaluateMeaningfulChanges({
      originalContent: original,
      proposedContent,
      changes: allChanges,
      jobAnalysis: analysis.jobAnalysis,
    });

    const unmatched = analysis.evidenceMatches
      .filter((m) => m.status === "UNVERIFIED" || m.status === "CONFIRMED_MISSING")
      .map((m) => m.requirement);

    const unresolvedQuestions = analysis.followUpQuestions.map((q) => q.prompt);

    const warnings: string[] = [];
    if (analysis.compatibilityWarning.visible) {
      warnings.push(analysis.compatibilityWarning.message);
    }
    for (const c of analysis.jobAnalysis.contradictions) {
      warnings.push(c);
    }
    if (grounded.rejected_claims.length > 0) {
      warnings.push(
        `${grounded.rejected_claims.length} unverified AI claim(s) could not be grounded in your career evidence and were excluded.`
      );
    }

    let generationStatus: TailoringResponseBundle["generationStatus"] = "success";
    let statusMessage =
      "Tailored draft generated and verified against your career evidence.";

    if (!meaningful.hasMeaningfulChange) {
      generationStatus = "no_meaningful_change";
      statusMessage =
        analysis.strategy === "mismatch" || unmatched.length > 0
          ? "We could not make meaningful improvements without additional information."
          : "Your resume is already aligned with the available evidence.";
    } else if (
      grounded.rejected_claims.length > 0 ||
      analysis.compatibilityWarning.severity === "critical"
    ) {
      generationStatus = "partial";
      statusMessage =
        analysis.compatibilityWarning.severity === "critical"
          ? "Tailored using your verified transferable strengths, while preserving mandatory compatibility warnings."
          : "Some suggested changes could not be verified and were excluded.";
    }

    detectedRole =
      input.roleTitle ||
      (appearsInSource(input.jobDescription, generated.data.detected_role_title)
        ? generated.data.detected_role_title
        : analysis.jobAnalysis.jobTitle ?? undefined);
    detectedCompany =
      input.companyName ||
      (appearsInSource(input.jobDescription, generated.data.detected_company_name)
        ? generated.data.detected_company_name
        : analysis.jobAnalysis.companyName ?? undefined);

    const postEligibility = buildEligibilityAnalysis({
      content: proposedContent,
      templateId,
      jobAnalysis: analysis.jobAnalysis,
      matches: analysis.evidenceMatches,
      experienceReport: analysis.experienceReport,
      evidencePool: analysis.evidencePool,
      strategy: analysis.strategy,
    });

    latestDiffItems = grounded.diff_items;
    latestRejected = grounded.rejected_claims;
    malformedResponseCount = review?.counters.malformedCount ?? 0;
    validAiEditCount = review
      ? review.counters.validCount
      : grounded.diff_items.length;
    appliedAiEditCount = grounded.diff_items.filter(
      (d) => d.status === "accepted" || d.status === "edited"
    ).length;
    deterministicChangeCount = skillAndOrder.changes.length;
    latestBundle = {
      strategy: analysis.strategy,
      generationStatus,
      statusMessage,
      jobAnalysis: analysis.jobAnalysis,
      evidenceMatches: analysis.evidenceMatches,
      experienceReport: analysis.experienceReport,
      eligibility: postEligibility,
      compatibilityWarning: analysis.compatibilityWarning,
      followUpQuestions: analysis.followUpQuestions,
      changes: allChanges,
      originalContent: original,
      proposedContent,
      unmatchedRequirements: unmatched,
      unresolvedQuestions,
      warnings: [...new Set(warnings)],
      rejectedClaims: grounded.rejected_claims,
      meaningfulChangeSummary: {
        hasMeaningfulChange: meaningful.hasMeaningfulChange,
        score: meaningful.score,
        summaryChanged: meaningful.summaryChanged,
        bulletRewriteCount: meaningful.bulletRewriteCount,
        skillReorderedCount: meaningful.skillReorderedCount,
        skillReclassifiedCount: meaningful.skillReclassifiedCount,
        sectionReorderedCount: meaningful.sectionReorderedCount,
        excludedItemCount: meaningful.excludedItemCount,
        includedItemCount: meaningful.includedItemCount,
        noOpReasons: meaningful.noOpReasons,
      },
    };


  }

  if (!latestBundle) {
    throw new AIExecutionError("AI tailoring failed to produce output.", []);
  }

  const before = analyzeResume(
    original,
    templateId,
    analysis.jobAnalysis.normalizedText
  );
  const after = analyzeResume(
    latestBundle.proposedContent,
    templateId,
    analysis.jobAnalysis.normalizedText
  );

  const meta: TailoringSnapshotMetadata = {
    sourceResumeId: input.sourceResumeId ?? null,
    sourceResumeVersion: input.sourceResumeVersion ?? null,
    tailoringStrategy: latestBundle.strategy,
    generationStatus: latestBundle.generationStatus,
    statusMessage: latestBundle.statusMessage,
    targetJobTitle: detectedRole ?? null,
    targetCompany: detectedCompany ?? null,
    engineVersion: TAILORING_ENGINE_VERSION,
    compatibilityWarning: latestBundle.compatibilityWarning,
    experienceReport: latestBundle.experienceReport,
    eligibility: latestBundle.eligibility,
    changes: latestBundle.changes,
    unmatchedRequirements: latestBundle.unmatchedRequirements,
    unresolvedQuestions: latestBundle.unresolvedQuestions,
    rejectedClaims: latestRejected,
  };

  const persistedContent = syncContentFitMode(
    {
      ...latestBundle.proposedContent,
      tailoring_meta: meta as unknown as Record<string, unknown>,
    },
    effectiveSpacingMode
  );

  const diagnostics = buildSafeTailoringDiagnostics({
    correlationId,
    selectedResumeId: input.sourceResumeId ?? null,
    baseResumeVersion: input.sourceResumeVersion ?? null,
    jobDescriptionLength: input.jobDescription.length,
    inputSectionCount: analysis.evidencePool.length,
    selectedEvidenceCount:
      latestBundle.proposedContent.experience.length +
      latestBundle.proposedContent.projects.length +
      latestBundle.proposedContent.skills.length,
    aiProviderStatus: providerUsed,
    modelIdentifier: modelUsed,
    responseDurationMs: Date.now() - startedAt,
    structuredValidationStatus: latestRejected.length > 0 ? "repaired" : "valid",
    changedSectionCount: new Set(latestBundle.changes.map((c) => c.section)).size,
    addedBulletCount: latestBundle.meaningfulChangeSummary.includedItemCount,
    removedBulletCount: latestBundle.meaningfulChangeSummary.excludedItemCount,
    reorderedItemCount:
      latestBundle.meaningfulChangeSummary.skillReorderedCount +
      latestBundle.meaningfulChangeSummary.sectionReorderedCount,
    rejectedClaimCount: latestRejected.length,
    malformedResponseCount,
    validAiEditCount,
    appliedAiEditCount,
    deterministicChangeCount,
    fallbackReason: null,
    databasePersistenceStatus: "not_persisted",
    renderedDocumentVersion: null,
    finalPageCount: null,
    tokenUsage: { aiRequestCount: aiCallCount },
  });
  emitDevTailoringDiagnostic(diagnostics);
  latestBundle.diagnostics = diagnostics;

  return {
    bundle: latestBundle,
    diffItems: latestDiffItems,
    persistedContent,
    effectiveSpacingMode,
    detectedRole,
    detectedCompany,
    beforeScore: before.score,
    afterScore: after.score,
    matchedKeywords: after.matched,
    missingKeywords: after.missing,
    providerUsed,
    modelUsed,
  };
}
