import { NextResponse } from "next/server";
import { TailorV2RequestSchema, TAILORING_ENGINE_VERSION } from "@/features/tailoring/schemas";
import {
  analyzeTailoringOpportunity,
  runTailoringGeneration,
} from "@/features/tailoring/services/tailoringEngine";
import { appearsInSource } from "@/lib/ai/grounding";
import { buildFit, fitGemini, fitInput, fitSchema } from "@/lib/ai/job-fit";
import { AIExecutionError, AIProviderConfigError, generateStructuredJson } from "@/lib/ai/provider";
import { AiPrivacyError, type PiiContactContext } from "@/lib/ai/sanitize-pii";
import { parseJsonBody } from "@/lib/api/helpers";
import { apiErrorResponse, HttpError, verifyAuthenticatedRequest } from "@/lib/auth/verify";
import { analyzeResume } from "@/lib/resume/analysis";
import {
  buildSyncedResumePersistencePayload,
  computeResumeAnalysis,
} from "@/lib/resume/analysis-engine";
import { buildBaseResumeContent } from "@/lib/resume/base-resume";
import { ENTRY_SECTIONS, type EntrySection } from "@/lib/resume/document";
import { enforceQuota } from "@/lib/security/quota";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { syncContentFitMode, withSpacingModeFallback } from "@/lib/supabase/spacing-fallback";
import { safeRandomUuid } from "@/lib/uuid";
import type { MasterBankItem, TailoredResume, TailoredResumeContent } from "@/types/resume";

export const runtime = "nodejs";
export const maxDuration = 60;

function mergePiiContext(
  profile: PiiContactContext | undefined,
  contact: Partial<PiiContactContext> | undefined
): PiiContactContext {
  const socialLinks = [
    ...(profile?.social_links ?? []),
    ...(contact?.social_links ?? []),
  ];
  return {
    full_name: contact?.full_name?.trim() || profile?.full_name || null,
    email: contact?.email?.trim() || profile?.email || null,
    phone: contact?.phone?.trim() || profile?.phone || null,
    location: contact?.location?.trim() || profile?.location || null,
    linkedin_url: contact?.linkedin_url?.trim() || profile?.linkedin_url || null,
    github_url: contact?.github_url?.trim() || profile?.github_url || null,
    portfolio_url: contact?.portfolio_url?.trim() || profile?.portfolio_url || null,
    ...(socialLinks.length > 0 ? { social_links: socialLinks } : {}),
  };
}

export async function POST(request: Request) {
  try {
    const user = await verifyAuthenticatedRequest(request);
    const input = TailorV2RequestSchema.parse(await parseJsonBody(request, 128 * 1024));
    const db = getSupabaseServerClient();
    const groups = Object.keys(ENTRY_SECTIONS) as EntrySection[];
    const mode = new URL(request.url).searchParams.get("mode");

    // Optional AI Job Fit Review (project/bullet evidence + curated learning resources).
    // Strictly read-only: queries only the selected owned resume (or Career Profile),
    // redacts candidate PII before prompting, and never inserts or mutates a draft.
    if (mode === "fit") {
      let fitSourceContent: Partial<TailoredResumeContent>;
      if (input.source_resume_id) {
        const sourceOnly = await db
          .from("tailored_resumes")
          .select("id, revision, template_id, spacing_mode, tailored_content")
          .eq("id", input.source_resume_id)
          .eq("user_id", user.uid)
          .maybeSingle<
            Pick<
              TailoredResume,
              "id" | "revision" | "template_id" | "spacing_mode" | "tailored_content"
            >
          >();
        if (sourceOnly.error) throw new Error("Could not load resume source.");
        if (!sourceOnly.data) throw new HttpError("Source resume not found.", 404);
        fitSourceContent = sourceOnly.data.tailored_content ?? {};
      } else {
        const bankOnly = await db
          .from("master_bank_items")
          .select("*")
          .eq("user_id", user.uid)
          .order("sort_order")
          .order("created_at")
          .returns<MasterBankItem[]>();
        if (bankOnly.error) throw new Error("Could not load career profile.");
        fitSourceContent = buildBaseResumeContent(user.profile, bankOnly.data ?? []);
      }

      const fitHidden = new Set(fitSourceContent.layout?.hidden_sections ?? []);
      const visibleItems = groups.flatMap((group) =>
        fitHidden.has(group) ? [] : (fitSourceContent[group] ?? [])
      );
      const visibleSummary = fitHidden.has("summary") ? "" : (fitSourceContent.summary ?? "");
      const visibleLanguages = fitHidden.has("languages")
        ? []
        : (fitSourceContent.languages ?? []);

      const hasVisibleEvidence =
        Boolean(visibleSummary.trim()) ||
        visibleItems.some((item) => item.metadata?.visible !== false && Boolean(item.title?.trim())) ||
        visibleLanguages.some((lang) => Boolean(lang.name?.trim()));
      if (!hasVisibleEvidence) {
        throw new HttpError(
          "Add visible experience, projects, education, skills, or a summary (or choose a saved resume) before reviewing job fit.",
          400
        );
      }

      const piiContext = mergePiiContext(user.profile, fitSourceContent.contact);
      const { sanitizedJob, evidence, systemPrompt, userPrompt } = fitInput(
        input.job_description,
        visibleSummary,
        visibleItems,
        visibleLanguages,
        piiContext
      );
      if (userPrompt.length > 90_000) {
        throw new HttpError("Select a shorter resume for the fit review.", 413);
      }

      await enforceQuota(request, "ai", user);
      const result = await generateStructuredJson({
        systemPrompt,
        userPrompt,
        schema: fitSchema,
        geminiSchema: fitGemini,
        temperature: 0,
      });
      return NextResponse.json(buildFit(sanitizedJob, evidence, result.data, piiContext), {
        headers: { "Cache-Control": "private, no-store" },
      });
    }

    const bankPromise = db
      .from("master_bank_items")
      .select("*")
      .eq("user_id", user.uid)
      .order("sort_order")
      .order("created_at")
      .returns<MasterBankItem[]>();

    const sourcePromise = input.source_resume_id
      ? db
          .from("tailored_resumes")
          .select("id, revision, template_id, spacing_mode, tailored_content")
          .eq("id", input.source_resume_id)
          .eq("user_id", user.uid)
          .maybeSingle<
            Pick<
              TailoredResume,
              "id" | "revision" | "template_id" | "spacing_mode" | "tailored_content"
            >
          >()
      : Promise.resolve({ data: null, error: null });

    const [bankResult, sourceResult] = await Promise.all([
      bankPromise,
      sourcePromise,
    ]);

    if (bankResult.error) throw new Error("Could not load career profile.");
    if (sourceResult.error) throw new Error("Could not load resume source.");
    if (input.source_resume_id && !sourceResult.data) {
      throw new HttpError("Source resume not found.", 404);
    }

    let careerItems = bankResult.data ?? [];
    const baseSourceContent = sourceResult.data?.tailored_content ?? null;
    const original: TailoredResumeContent = baseSourceContent
      ? structuredClone(baseSourceContent)
      : buildBaseResumeContent(user.profile, careerItems);

    // Explicitly add user-confirmed additions to temporary tailoring items (and ONLY
    // save to permanent Career Profile if the user explicitly opted in).
    const confirmedTempItems: MasterBankItem[] = input.confirmed_profile_additions.map(
      (addition, idx) => ({
        id: safeRandomUuid(),
        user_id: user.uid,
        item_type: addition.item_type,
        title: addition.title,
        subtitle: addition.subtitle ?? null,
        location: null,
        start_date: addition.start_date ?? null,
        end_date: addition.end_date ?? null,
        is_current: false,
        bullets: addition.bullets,
        tags: addition.tags,
        metadata: {},
        sort_order: careerItems.length + idx,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
    );

    if (input.save_confirmed_to_profile && confirmedTempItems.length > 0) {
      const insertRows = confirmedTempItems.map((item) => ({
        user_id: user.uid,
        item_type: item.item_type,
        title: item.title,
        subtitle: item.subtitle,
        start_date: item.start_date,
        end_date: item.end_date,
        bullets: item.bullets,
        tags: item.tags,
        sort_order: item.sort_order,
      }));
      const savedBank = await db
        .from("master_bank_items")
        .insert(insertRows)
        .select("*")
        .returns<MasterBankItem[]>();
      if (!savedBank.error && savedBank.data) {
        careerItems = [...careerItems, ...savedBank.data];
      } else {
        careerItems = [...careerItems, ...confirmedTempItems];
      }
    } else if (confirmedTempItems.length > 0) {
      careerItems = [...careerItems, ...confirmedTempItems];
    }

    // Mode 1: Saving an already-generated & user-reviewed proposal (no redundant AI call)
    if (input.approved_content && input.persist) {
      if (input.client_request_id) {
        const existingReplay = await db
          .from("tailored_resumes")
          .select("*")
          .eq("user_id", user.uid)
          .eq("client_request_id", input.client_request_id)
          .maybeSingle<TailoredResume>();
        if (existingReplay.data) {
          return NextResponse.json(
            {
              status: "ok",
              persisted: true,
              duplicate: true,
              resume: existingReplay.data,
            },
            { status: 200, headers: { "Cache-Control": "private, no-store" } }
          );
        }
      }

      const preAnalysis = await analyzeTailoringOpportunity({
        profile: user.profile,
        careerProfileItems: careerItems,
        baseContent: original,
        sourceResumeId: sourceResult.data?.id ?? null,
        sourceResumeVersion: sourceResult.data?.revision ?? null,
        jobDescription: input.job_description,
        companyName: input.company_name,
        roleTitle: input.role_title,
        templateId: input.template_id,
        followUpAnswers: input.follow_up_answers,
        useAi: false,
        excludedEntryIds: input.excluded_entry_ids,
      });

      const beforeAnalysis = computeResumeAnalysis({
        content: original,
        templateId: input.template_id,
        spacingMode: input.spacing_mode,
        jobDescription: preAnalysis.jobAnalysis.normalizedText,
      });
      const after = analyzeResume(
        input.approved_content,
        input.template_id,
        preAnalysis.jobAnalysis.normalizedText
      );
      const afterSynced = buildSyncedResumePersistencePayload({
        content: input.approved_content,
        templateId: input.template_id,
        spacingMode: input.spacing_mode,
        jobDescription: preAnalysis.jobAnalysis.normalizedText,
        baselineContent: original,
      });

      const role =
        input.role_title ||
        preAnalysis.jobAnalysis.jobTitle ||
        undefined;
      const company =
        input.company_name ||
        (preAnalysis.jobAnalysis.companyName &&
        appearsInSource(input.job_description, preAnalysis.jobAnalysis.companyName)
          ? preAnalysis.jobAnalysis.companyName
          : undefined);
      const title = [role || "Tailored Resume", company]
        .filter(Boolean)
        .join(" — ")
        .slice(0, 200);

      const meta = {
        sourceResumeId: sourceResult.data?.id ?? null,
        sourceResumeVersion: sourceResult.data?.revision ?? null,
        tailoringStrategy: preAnalysis.strategy,
        generationStatus: "success" as const,
        statusMessage: "User-reviewed tailored snapshot saved.",
        targetJobTitle: role ?? null,
        targetCompany: company ?? null,
        engineVersion: TAILORING_ENGINE_VERSION,
        compatibilityWarning: preAnalysis.compatibilityWarning,
        experienceReport: preAnalysis.experienceReport,
        eligibility: preAnalysis.eligibility,
        changes: input.approved_changes ?? [],
        unmatchedRequirements: [],
        unresolvedQuestions: [],
        rejectedClaims: [],
      };

      const persistedApproved = syncContentFitMode(
        {
          ...afterSynced.tailoredContent,
          tailoring_meta: meta as unknown as Record<string, unknown>,
        },
        input.spacing_mode
      );

      const approvedDiffs = (input.approved_changes ?? [])
        .filter((c) => c.action === "rewrite" && c.originalText !== undefined && c.proposedText)
        .map((c) => ({
          id: c.id,
          section: c.section as TailoredResume["diff_items"][number]["section"],
          source_item_id: c.entryId ?? null,
          bullet_index: c.bulletIndex ?? null,
          original_text: c.originalText ?? "",
          suggested_text: c.proposedText ?? "",
          edited_text: c.editedText ?? null,
          matched_keywords: c.matchedKeywords ?? [],
          rationale: c.reason,
          status: c.status,
        }));

      const savedRow = await withSpacingModeFallback(input.spacing_mode, async (effectiveMode) =>
        db
          .from("tailored_resumes")
          .insert({
            user_id: user.uid,
            ...(input.client_request_id ? { client_request_id: input.client_request_id } : {}),
            title,
            kind: "tailored",
            template_id: input.template_id,
            spacing_mode: effectiveMode ?? "standard",
            tailored_content: persistedApproved,
            diff_items: approvedDiffs,
            job_title: role,
            job_description: input.job_description,
            analysis_source: original,
            ats_score_before:
              beforeAnalysis.jobMatch?.score ?? beforeAnalysis.atsCompatibility.score,
            ats_score_after: afterSynced.atsScoreAfter,
            missing_skills: after.missing.map((skill) => ({
              skill,
              importance: "preferred",
              context: "Term found in the job description.",
            })),
          })
          .select("*")
          .single<TailoredResume>()
      );

      if (savedRow.error?.code === "23505" && input.client_request_id) {
        const replay = await db
          .from("tailored_resumes")
          .select("*")
          .eq("user_id", user.uid)
          .eq("client_request_id", input.client_request_id)
          .maybeSingle<TailoredResume>();
        if (replay.data) {
          return NextResponse.json(
            { status: "ok", persisted: true, duplicate: true, resume: replay.data },
            { status: 200, headers: { "Cache-Control": "private, no-store" } }
          );
        }
      }
      if (savedRow.error || !savedRow.data) {
        throw new Error("Could not save tailored resume.");
      }

      return NextResponse.json(
        {
          status: "ok",
          persisted: true,
          matched_keywords: after.matched,
          resume: savedRow.data,
        },
        { status: 201, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    // Check core evidence presence before consuming AI quota
    const hidden = new Set(original.layout?.hidden_sections ?? []);
    const allItemsForCheck = [
      ...careerItems,
      ...groups.flatMap((group) => (hidden.has(group) ? [] : original[group] ?? [])),
    ];
    const hasCoreItems = allItemsForCheck.some(
      (item) =>
        (item.item_type === "experience" ||
          item.item_type === "project" ||
          item.item_type === "education" ||
          item.item_type === "skill") &&
        item.metadata?.visible !== false &&
        Boolean(item.title.trim())
    );
    const summary = hidden.has("summary") ? "" : original.summary;
    if (!hasCoreItems && !summary.trim()) {
      throw new HttpError(
        "Add experience, projects, education, skills, or a summary (or choose a saved resume) before tailoring.",
        400
      );
    }

    await enforceQuota(request, "ai", user);

    const generated = await runTailoringGeneration({
      profile: user.profile,
      careerProfileItems: careerItems,
      baseContent: baseSourceContent,
      sourceResumeId: sourceResult.data?.id ?? null,
      sourceResumeVersion: sourceResult.data?.revision ?? null,
      jobDescription: input.job_description,
      companyName: input.company_name,
      roleTitle: input.role_title,
      templateId: input.template_id,
      spacingMode: input.spacing_mode,
      preserveFormatting: input.preserve_formatting,
      followUpAnswers: input.follow_up_answers,
      excludedEntryIds: input.excluded_entry_ids,
      regenerateSection: input.regenerate_section,
    });

    // If user only requested local preview/review BEFORE persisting, return the complete bundle without DB write
    if (!input.persist) {
      return NextResponse.json(
        {
          status:
            generated.bundle.generationStatus === "no_meaningful_change"
              ? "no_meaningful_change"
              : "ok",
          persisted: false,
          provider_used: generated.providerUsed,
          model: generated.modelUsed,
          matched_keywords: generated.matchedKeywords,
          missing_keywords: generated.missingKeywords,
          ats_score_before: generated.beforeScore,
          ats_score_after: generated.afterScore,
          spacing_mode: generated.effectiveSpacingMode,
          diff_items: generated.diffItems,
          tailoring: generated.bundle,
        },
        { status: 200, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    // Never persist or claim 201 success on an unchanged no-op output unless user acknowledged continuation
    if (
      generated.bundle.generationStatus === "no_meaningful_change" &&
      !input.acknowledged_mismatch
    ) {
      return NextResponse.json(
        {
          status: "no_meaningful_change",
          persisted: false,
          provider_used: generated.providerUsed,
          model: generated.modelUsed,
          matched_keywords: generated.matchedKeywords,
          tailoring: generated.bundle,
        },
        { status: 200, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const title = [generated.detectedRole || "Tailored Resume", generated.detectedCompany]
      .filter(Boolean)
      .join(" — ")
      .slice(0, 200);

    const syncedGenerated = buildSyncedResumePersistencePayload({
      content: generated.persistedContent,
      templateId: input.template_id,
      spacingMode: generated.effectiveSpacingMode,
      jobDescription: input.job_description,
      baselineContent: original,
    });
    const beforeAnalysisGen = computeResumeAnalysis({
      content: original,
      templateId: input.template_id,
      spacingMode: input.spacing_mode,
      jobDescription: input.job_description,
    });

    const insertResult = await withSpacingModeFallback(
      generated.effectiveSpacingMode,
      async (effectiveMode) =>
        db
          .from("tailored_resumes")
          .insert({
            user_id: user.uid,
            ...(input.client_request_id ? { client_request_id: input.client_request_id } : {}),
            title,
            kind: "tailored",
            template_id: input.template_id,
            spacing_mode: effectiveMode ?? "standard",
            tailored_content: syncedGenerated.tailoredContent,
            diff_items: generated.diffItems,
            job_title: generated.detectedRole,
            job_description: input.job_description,
            analysis_source: original,
            ats_score_before:
              beforeAnalysisGen.jobMatch?.score ?? beforeAnalysisGen.atsCompatibility.score,
            ats_score_after: syncedGenerated.atsScoreAfter,
            missing_skills: generated.missingKeywords.map((skill) => ({
              skill,
              importance: "preferred",
              context: "Term found in the job description.",
            })),
          })
          .select("*")
          .single<TailoredResume>()
    );

    if (insertResult.error || !insertResult.data) {
      throw new Error("Could not create tailored resume.");
    }

    return NextResponse.json(
      {
        status: "ok",
        persisted: true,
        provider_used: generated.providerUsed,
        model: generated.modelUsed,
        matched_keywords: generated.matchedKeywords,
        tailoring: generated.bundle,
        resume: insertResult.data,
      },
      { status: 201, headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    if (error instanceof AiPrivacyError) {
      return NextResponse.json(
        { error: "Could not safely redact personal details for AI processing. Your draft is safe." },
        { status: 422 }
      );
    }
    if (error instanceof AIProviderConfigError) {
      return NextResponse.json(
        { error: "AI tailoring is temporarily unavailable in this environment. Your draft is safe." },
        { status: 503 }
      );
    }
    if (error instanceof AIExecutionError) {
      return NextResponse.json(
        { error: "The AI service could not finish tailoring cleanly. Your draft is safe — please retry." },
        { status: 502 }
      );
    }
    return apiErrorResponse(error);
  }
}
