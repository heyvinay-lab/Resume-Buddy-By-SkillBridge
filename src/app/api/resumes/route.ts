import { NextResponse } from "next/server";
import {
  DEFAULT_RESUME_TEMPLATE_ID,
  resolveActiveTemplateId,
} from "@/components/templates/registry";
import { BaseResumeCreateSchema, ResumeCreateSchema } from "@/lib/ai/schemas";
import { parseJsonBody } from "@/lib/api/helpers";
import { apiErrorResponse, HttpError, verifyAuthenticatedRequest } from "@/lib/auth/verify";
import {
  buildSyncedResumePersistencePayload,
  extractAnalysisSnapshot,
} from "@/lib/resume/analysis-engine";
import { buildBaseResumeContent, upsertBaseResume } from "@/lib/resume/base-resume";
import { DEFAULT_RESUME_LAYOUT, emptyResume, resumeFromImport } from "@/lib/resume/document";
import { resolveEffectiveSpacingMode } from "@/lib/resume/spacing-preference";
import { runWithServerTimer, ServerTimer } from "@/lib/perf/server-timing";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import { syncContentFitMode, withSpacingModeFallback } from "@/lib/supabase/spacing-fallback";
import type {
  MasterBankItem,
  ResumeListItem,
  ResumePreviewSnippet,
  TailoredResume,
  TailoredResumeContent,
} from "@/types/resume";

export const runtime = "nodejs";

const SUMMARY_SELECT = [
  "id",
  "user_id",
  "title",
  "kind",
  "revision",
  "job_title",
  "template_id",
  "spacing_mode",
  "ats_score_after",
  "created_at",
  "updated_at",
  "contact_name:tailored_content->contact->>full_name",
  "contact_location:tailored_content->contact->>location",
  "contact_email:tailored_content->contact->>email",
  "accent_color:tailored_content->layout->>accent_color",
  "summary_snippet:tailored_content->>summary",
  "first_exp_title:tailored_content->experience->0->>title",
  "first_exp_company:tailored_content->experience->0->>subtitle",
  "first_exp_bullet:tailored_content->experience->0->bullets->>0",
  "first_proj_title:tailored_content->projects->0->>title",
  "skill_group_tags:tailored_content->skills->0->tags",
  "analysis_snapshot:tailored_content->analysis_snapshot",
].join(",");

interface RawSummaryRow extends Omit<ResumeListItem, "preview_snippet" | "analysis_snapshot"> {
  contact_name?: string | null;
  contact_location?: string | null;
  contact_email?: string | null;
  accent_color?: string | null;
  summary_snippet?: string | null;
  first_exp_title?: string | null;
  first_exp_company?: string | null;
  first_exp_bullet?: string | null;
  first_proj_title?: string | null;
  skill_group_tags?: unknown;
  analysis_snapshot?: unknown;
  tailored_content?: TailoredResumeContent;
}

function buildSnippetFromRow(row: RawSummaryRow): ResumePreviewSnippet {
  const tc = row.tailored_content;
  const fullName =
    (typeof row.contact_name === "string" && row.contact_name.trim()) ||
    tc?.contact?.full_name ||
    "Untitled Resume";
  const location =
    (typeof row.contact_location === "string" && row.contact_location.trim()) ||
    tc?.contact?.location ||
    "";
  const email =
    (typeof row.contact_email === "string" && row.contact_email.trim()) ||
    tc?.contact?.email ||
    "";
  const contactLine = [location, email].filter(Boolean).join(" · ");

  const rawSummary =
    (typeof row.summary_snippet === "string" ? row.summary_snippet : tc?.summary) ?? "";
  const summary = rawSummary.trim() ? rawSummary.trim().slice(0, 140) : null;

  const firstExp = tc?.experience?.[0];
  const expTitle =
    (typeof row.first_exp_title === "string" ? row.first_exp_title : firstExp?.title) ?? "";
  const expCompany =
    (typeof row.first_exp_company === "string" ? row.first_exp_company : firstExp?.subtitle) ?? "";
  const projTitle =
    (typeof row.first_proj_title === "string"
      ? row.first_proj_title
      : tc?.projects?.[0]?.title) ?? "";

  const primaryRole = expTitle
    ? [expTitle, expCompany].filter(Boolean).join(" — ")
    : projTitle || null;

  const rawBullet =
    (typeof row.first_exp_bullet === "string"
      ? row.first_exp_bullet
      : firstExp?.bullets?.[0]) ?? "";
  const primaryBullet = rawBullet.trim() ? rawBullet.trim().slice(0, 120) : null;

  const rawTags = Array.isArray(row.skill_group_tags)
    ? row.skill_group_tags
    : tc?.skills?.[0]?.tags;
  const skillTags = Array.isArray(rawTags)
    ? rawTags
        .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
        .slice(0, 5)
    : [];

  const rawAccent =
    (typeof row.accent_color === "string"
      ? row.accent_color
      : tc?.layout?.accent_color) ?? "";
  const accentColor = /^#[0-9a-f]{6}$/i.test(rawAccent.trim())
    ? rawAccent.trim()
    : "#7f13ec";

  return {
    full_name: fullName,
    contact_line: contactLine,
    summary,
    primary_role: primaryRole,
    primary_bullet: primaryBullet,
    skill_tags: skillTags,
    accent_color: accentColor,
  };
}

async function loadPublishedMetaMap(
  supabase: ReturnType<typeof getSupabaseServerClient>,
  ids: string[]
) {
  const publishedMeta = new Map<
    string,
    { mode: "fixed" | "live"; updated_at: string | null }
  >();
  if (ids.length === 0) return publishedMeta;

  const publications = await supabase
    .from("resume_publications")
    .select("resume_id, settings, updated_at")
    .in("resume_id", ids)
    .eq("published", true);
  if (publications.error) throw new Error("Could not load publication statuses.");

  for (const row of publications.data ?? []) {
    const settings = row.settings as { mode?: unknown } | null;
    publishedMeta.set(row.resume_id, {
      mode: settings?.mode === "live" ? "live" : "fixed",
      updated_at: typeof row.updated_at === "string" ? row.updated_at : null,
    });
  }
  return publishedMeta;
}

interface EmbeddedPublicationRow {
  published?: boolean | null;
  settings?: { mode?: unknown } | null;
  updated_at?: string | null;
}

const SUMMARY_SELECT_WITH_PUBLICATIONS = `${SUMMARY_SELECT}, resume_publications(published, settings, updated_at)`;

function isMissingPublicationRelation(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "PGRST200" || error.code === "42703") return true;
  return /relationship|resume_publications/i.test(error.message ?? "");
}

function resolvePublicationMetaFromRows<
  T extends { id: string; resume_publications?: EmbeddedPublicationRow | EmbeddedPublicationRow[] | null }
>(rows: T[]) {
  const publishedMeta = new Map<
    string,
    { mode: "fixed" | "live"; updated_at: string | null }
  >();
  const missingEmbedIds: string[] = [];

  for (const row of rows) {
    if (!("resume_publications" in row)) {
      missingEmbedIds.push(row.id);
      continue;
    }
    const rawEmbed = row.resume_publications;
    const embedList = Array.isArray(rawEmbed) ? rawEmbed : rawEmbed ? [rawEmbed] : [];
    const activePub = embedList.find((entry) => entry?.published === true);
    if (activePub) {
      publishedMeta.set(row.id, {
        mode: activePub.settings?.mode === "live" ? "live" : "fixed",
        updated_at: typeof activePub.updated_at === "string" ? activePub.updated_at : null,
      });
    }
  }

  return { publishedMeta, missingEmbedIds };
}

export async function GET(request: Request) {
  const timer = new ServerTimer();
  return runWithServerTimer(timer, async () => {
    try {
      const authUser = await verifyAuthenticatedRequest(request, {
        includeProfile: false,
      });
      timer.start("db_client");
      const supabase = getSupabaseServerClient();
      timer.end("db_client");
      const view = new URL(request.url).searchParams.get("view");
      const summaryOnly = view === "summary";

      if (summaryOnly) {
        type SummaryRowWithEmbed = RawSummaryRow & {
          resume_publications?: EmbeddedPublicationRow | EmbeddedPublicationRow[] | null;
        };

        let { data: rows, error } = await timer.time("db_resumes", () =>
          supabase
            .from("tailored_resumes")
            .select(SUMMARY_SELECT_WITH_PUBLICATIONS)
            .eq("user_id", authUser.uid)
            .order("updated_at", { ascending: false })
            .returns<SummaryRowWithEmbed[]>()
        );

        if (error && isMissingPublicationRelation(error)) {
          ({ data: rows, error } = await timer.time("db_resumes_fallback", () =>
            supabase
              .from("tailored_resumes")
              .select(SUMMARY_SELECT)
              .eq("user_id", authUser.uid)
              .order("updated_at", { ascending: false })
              .returns<SummaryRowWithEmbed[]>()
          ));
        }

        if (error) {
          throw new Error(`Failed to fetch resumes: ${error.message}`);
        }

        const safeRows = rows ?? [];
        const { publishedMeta, missingEmbedIds } = resolvePublicationMetaFromRows(safeRows);
        if (missingEmbedIds.length > 0) {
          const fallbackMap = await timer.time("db_publications", () =>
            loadPublishedMetaMap(supabase, missingEmbedIds)
          );
          for (const [id, meta] of fallbackMap.entries()) {
            publishedMeta.set(id, meta);
          }
        }

      timer.start("transform");
      const list: ResumeListItem[] = (rows ?? []).map((row) => {
        const meta = publishedMeta.get(row.id);
        const snapshot = extractAnalysisSnapshot({
          ...(row.tailored_content ?? ({} as TailoredResumeContent)),
          analysis_snapshot:
            (row.analysis_snapshot as TailoredResumeContent["analysis_snapshot"]) ??
            row.tailored_content?.analysis_snapshot ??
            null,
        });
        return {
          id: row.id,
          user_id: row.user_id,
          title: row.title,
          kind: row.kind,
          revision: row.revision,
          job_title: row.job_title,
          template_id: resolveActiveTemplateId(row.template_id),
          spacing_mode: row.spacing_mode,
          ats_score_after: row.ats_score_after,
          analysis_snapshot: snapshot,
          published: Boolean(meta),
          publication_mode: meta ? meta.mode : null,
          published_updated_at: meta ? meta.updated_at : null,
          created_at: row.created_at,
          updated_at: row.updated_at,
          preview_snippet: buildSnippetFromRow(row),
        };
      });
      timer.end("transform");

      timer.start("serialize");
      const res = NextResponse.json(
        { status: "ok", resumes: list },
        { headers: { "Cache-Control": "private, no-store" } }
      );
      timer.end("serialize");
      timer.applyToHeaders(res.headers);
      return res;
    }

    const { data: resumes, error } = await timer.time("db_resumes", () =>
      supabase
        .from("tailored_resumes")
        .select("*")
        .eq("user_id", authUser.uid)
        .order("updated_at", { ascending: false })
        .returns<TailoredResume[]>()
    );

    if (error) {
      throw new Error(`Failed to fetch resumes: ${error.message}`);
    }

    const publishedMeta = await timer.time("db_publications", () =>
      loadPublishedMetaMap(
        supabase,
        (resumes ?? []).map((resume) => resume.id)
      )
    );
    timer.start("transform");
    const mapped = (resumes ?? []).map((resume) => {
      const meta = publishedMeta.get(resume.id);
      return {
        ...resume,
        published: Boolean(meta),
        publication_mode: meta ? meta.mode : null,
        published_updated_at: meta ? meta.updated_at : null,
      };
    });
    timer.end("transform");

    timer.start("serialize");
    const res = NextResponse.json(
      { status: "ok", resumes: mapped },
      { headers: { "Cache-Control": "private, no-store" } }
    );
    timer.end("serialize");
    timer.applyToHeaders(res.headers);
    return res;
    } catch (error) {
      return apiErrorResponse(error, timer);
    }
  });
}

export async function POST(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request);
    const rawBody = await parseJsonBody(request, undefined, true);
    const supabase = getSupabaseServerClient();
    if (typeof rawBody === "object" && rawBody !== null && "kind" in rawBody) {
      const input = ResumeCreateSchema.parse(rawBody);
      const lookup = () => supabase.from("tailored_resumes").select("*")
        .eq("user_id", authUser.uid).eq("client_request_id", input.request_id)
        .maybeSingle<TailoredResume>();
      const previous = await lookup();
      if (previous.error) throw new Error("Could not check creation request.");
      if (previous.data) {
      return NextResponse.json(
        { status: "ok", resume: previous.data },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

      let content = emptyResume(authUser.profile.full_name);
      let title = "Untitled resume";
      let templateId: TailoredResume["template_id"] = DEFAULT_RESUME_TEMPLATE_ID;
      let spacing: TailoredResume["spacing_mode"] = "auto";
      let kind: TailoredResume["kind"] = "manual";
      let jobTitle: string | null | undefined;
      let jobDescription: string | null | undefined;
      let analysisSource: TailoredResume["analysis_source"];
      if (input.kind === "manual") {
        title = input.title ?? title;
        const rawDoc = input.document ?? content;
        const { analysis_snapshot: _droppedSnapshot, ...cleanDoc } = rawDoc;
        void _droppedSnapshot;
        content = cleanDoc;
        templateId = resolveActiveTemplateId(input.template_id ?? templateId);
        spacing = input.spacing_mode ?? spacing;
        kind = input.resume_kind === "tailored" ? "tailored" : "manual";
        jobTitle = input.job_title ? input.job_title : undefined;
        jobDescription = input.job_description ? input.job_description : undefined;
        if (input.source_resume_id) {
          const source = await supabase
            .from("tailored_resumes")
            .select("id, analysis_source")
            .eq("id", input.source_resume_id)
            .eq("user_id", authUser.uid)
            .maybeSingle<Pick<TailoredResume, "id" | "analysis_source">>();
          if (source.error) throw new Error("Could not load source resume.");
          if (!source.data) throw new HttpError("Source resume not found.", 404);
          analysisSource = source.data.analysis_source;
        }
        if (input.layout) {
          content = {
            ...content,
            layout: {
              ...DEFAULT_RESUME_LAYOUT,
              ...content.layout,
              ...input.layout,
            },
          };
        }
      } else if (input.kind === "import") {
        content = resumeFromImport(input.draft, authUser.uid);
        title = input.draft.profile.full_name ? `${input.draft.profile.full_name} — Resume` : "Imported resume";
        kind = "import";
      } else if (input.kind === "profile") {
        const items = await supabase.from("master_bank_items").select("*")
          .eq("user_id", authUser.uid).returns<MasterBankItem[]>();
        if (items.error) throw new Error("Could not load career profile.");
        content = buildBaseResumeContent(authUser.profile, items.data ?? []);
        title = "Resume from career profile";
        templateId = resolveActiveTemplateId(input.template_id ?? templateId);
        spacing = input.spacing_mode ?? spacing;
        if (input.layout) {
          content = {
            ...content,
            layout: {
              ...DEFAULT_RESUME_LAYOUT,
              ...content.layout,
              ...input.layout,
            },
          };
        }
      } else {
        const source = await supabase.from("tailored_resumes").select("*")
          .eq("id", input.resume_id).eq("user_id", authUser.uid).maybeSingle<TailoredResume>();
        if (source.error) throw new Error("Could not load source resume.");
        if (!source.data) throw new HttpError("Resume not found.", 404);
        const original = source.data;
        content = original.tailored_content;
        title = `${original.title.slice(0, 193)} (copy)`;
        templateId = resolveActiveTemplateId(original.template_id);
        spacing = resolveEffectiveSpacingMode(
          original.spacing_mode,
          original.tailored_content.layout
        );
        kind = original.kind === "tailored" ? "tailored" : "manual";
        jobTitle = original.job_title;
        jobDescription = original.job_description;
        analysisSource = original.analysis_source;
      }

      const synced = buildSyncedResumePersistencePayload({
        content: syncContentFitMode(content, spacing),
        templateId,
        spacingMode: spacing,
        jobDescription,
        baselineContent: analysisSource,
      });
      const inserted = await withSpacingModeFallback(spacing, async (effectiveMode) =>
        supabase
          .from("tailored_resumes")
          .insert({
            user_id: authUser.uid,
            client_request_id: input.request_id,
            kind,
            title,
            template_id: templateId,
            spacing_mode: effectiveMode ?? "standard",
            tailored_content: synced.tailoredContent,
            ats_score_after: synced.atsScoreAfter,
            job_title: jobTitle,
            job_description: jobDescription,
            analysis_source: analysisSource,
          })
          .select("*")
          .single<TailoredResume>()
      );
      const resume = inserted.error?.code === "23505" ? (await lookup()).data : inserted.data;
      if (!resume) throw new Error("Could not create resume.");
      return NextResponse.json(
        { status: "ok", resume },
        { status: 201, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const parsed = BaseResumeCreateSchema.parse(rawBody);
    const { data: items, error: itemsError } = await supabase
      .from("master_bank_items")
      .select("*")
      .eq("user_id", authUser.uid)
      .order("sort_order", { ascending: true })
      .returns<MasterBankItem[]>();

    if (itemsError) {
      throw new Error(`Failed to load profile items: ${itemsError.message}`);
    }

    const baseResume = await upsertBaseResume({
      supabase,
      userId: authUser.uid,
      profile: authUser.profile,
      items: items ?? [],
      templateId: parsed.template_id,
      spacingMode: parsed.spacing_mode,
    });

    return NextResponse.json(
      {
        status: "ok",
        resume: baseResume,
      },
      { status: 201, headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
