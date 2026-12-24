"use client";

import dynamic from "next/dynamic";
import { memo } from "react";
import type {
  ResumePreviewSnippet,
  ResumeTemplateId,
  SpacingMode,
  TailoredResumeContent,
} from "@/types/resume";

const LazyResumeRenderer = dynamic(
  () =>
    import("@/components/templates/ResumeRenderer").then(
      (mod) => mod.ResumeRenderer
    ),
  {
    ssr: false,
    loading: () => (
      <div className="aspect-[210/297] w-full motion-safe:animate-pulse bg-white p-4">
        <div className="h-4 w-2/5 rounded bg-slate-200" />
        <div className="mt-2 h-2 w-3/5 rounded bg-slate-100" />
      </div>
    ),
  }
);

interface ResumeThumbnailProps {
  templateId: ResumeTemplateId;
  spacingMode: SpacingMode;
  content?: TailoredResumeContent;
  preview?: ResumePreviewSnippet;
  eagerFullRender?: boolean;
  className?: string;
  paperClassName?: string;
}

function snippetFromContent(
  content?: TailoredResumeContent
): ResumePreviewSnippet {
  if (!content) {
    return {
      full_name: "Untitled Resume",
      contact_line: "",
      summary: null,
      primary_role: null,
      primary_bullet: null,
      skill_tags: [],
      accent_color: "#7f13ec",
    };
  }
  const contactLine = [content.contact.location, content.contact.email]
    .filter((v): v is string => Boolean(v && v.trim()))
    .join(" · ");
  const exp = content.experience[0];
  const proj = content.projects[0];
  const primaryRole = exp
    ? [exp.title, exp.subtitle].filter(Boolean).join(" — ")
    : proj?.title ?? null;

  return {
    full_name: content.contact.full_name?.trim() || "Untitled Resume",
    contact_line: contactLine,
    summary: content.summary?.trim() ? content.summary.trim().slice(0, 140) : null,
    primary_role: primaryRole,
    primary_bullet: exp?.bullets?.[0]?.slice(0, 120) ?? null,
    skill_tags: (content.skills[0]?.tags ?? []).slice(0, 5),
    accent_color: content.layout?.accent_color || "#7f13ec",
  };
}

const LightweightResumeThumbnail = memo(function LightweightResumeThumbnail({
  snippet,
}: {
  snippet: ResumePreviewSnippet;
}) {
  const accent = /^#[0-9a-f]{6}$/i.test(snippet.accent_color)
    ? snippet.accent_color
    : "#7f13ec";

  return (
    <div
      className="aspect-[210/297] w-full overflow-hidden bg-white p-4 text-slate-900 select-none"
      style={{ contain: "layout style paint" }}
    >
      {/* Top nameplate mimicking Portfolio Classic two-column header */}
      <div className="flex items-start justify-between gap-2.5 border-b border-slate-200 pb-2.5">
        <div className="min-w-0 flex-1">
          <p className="truncate font-display text-[13px] leading-tight font-bold uppercase tracking-tight text-slate-900">
            {snippet.full_name}
          </p>
          {snippet.contact_line ? (
            <p className="mt-1 truncate text-[8.5px] leading-tight text-slate-500">
              {snippet.contact_line}
            </p>
          ) : (
            <div className="mt-1.5 h-1.5 w-32 rounded bg-slate-100" />
          )}
        </div>
        <div
          aria-hidden="true"
          className="grid h-7 w-7 shrink-0 grid-cols-3 gap-0.5 rounded border border-slate-200 bg-slate-50 p-1"
        >
          <span className="rounded-[1px] bg-slate-700" />
          <span className="rounded-[1px] bg-slate-300" />
          <span className="rounded-[1px] bg-slate-700" />
          <span className="rounded-[1px] bg-slate-300" />
          <span className="rounded-[1px] bg-slate-700" />
          <span className="rounded-[1px] bg-slate-300" />
          <span className="rounded-[1px] bg-slate-700" />
          <span className="rounded-[1px] bg-slate-300" />
          <span className="rounded-[1px] bg-slate-600" />
        </div>
      </div>

      {/* Two-column 63 / 37 Portfolio Classic mini layout */}
      <div className="mt-2.5 grid grid-cols-[minmax(0,63fr)_minmax(0,37fr)] gap-3">
        <div className="min-w-0 space-y-2.5">
          <div>
            <p className="text-[7.5px] font-bold uppercase tracking-[0.09em] text-slate-800">
              Professional Summary
            </p>
            {snippet.summary ? (
              <p className="mt-1 line-clamp-3 text-[8px] leading-[1.35] text-slate-600">
                {snippet.summary}
              </p>
            ) : (
              <div className="mt-1 space-y-1">
                <div className="h-1.5 w-full rounded bg-slate-100" />
                <div className="h-1.5 w-5/6 rounded bg-slate-100" />
              </div>
            )}
          </div>

          <div className="border-t border-slate-100 pt-2">
            <p className="text-[7.5px] font-bold uppercase tracking-[0.09em] text-slate-800">
              Experience
            </p>
            {snippet.primary_role ? (
              <div className="mt-1 space-y-0.5">
                <p className="truncate text-[8px] font-semibold text-slate-800">
                  {snippet.primary_role}
                </p>
                {snippet.primary_bullet ? (
                  <p className="line-clamp-2 text-[7.5px] leading-[1.35] text-slate-500">
                    • {snippet.primary_bullet}
                  </p>
                ) : null}
              </div>
            ) : (
              <div className="mt-1 space-y-1">
                <div className="h-1.5 w-3/4 rounded bg-slate-200" />
                <div className="h-1.5 w-full rounded bg-slate-100" />
              </div>
            )}
          </div>
        </div>

        <div className="min-w-0 space-y-2 border-l border-slate-200/80 pl-2.5">
          <div>
            <p className="text-[7.5px] font-bold uppercase tracking-[0.09em] text-slate-800">
              Technical Skills
            </p>
            <div className="mt-1 flex flex-wrap gap-1">
              {snippet.skill_tags.length > 0 ? (
                snippet.skill_tags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded px-1.5 py-[1px] text-[7px] font-medium text-slate-700"
                    style={{
                      backgroundColor: `${accent}14`,
                      borderLeft: `2px solid ${accent}`,
                    }}
                  >
                    {tag}
                  </span>
                ))
              ) : (
                <>
                  <span className="h-2.5 w-8 rounded bg-slate-100" />
                  <span className="h-2.5 w-10 rounded bg-slate-100" />
                  <span className="h-2.5 w-7 rounded bg-slate-100" />
                </>
              )}
            </div>
          </div>

          <div className="border-t border-slate-100 pt-2">
            <p className="text-[7.5px] font-bold uppercase tracking-[0.09em] text-slate-800">
              Education
            </p>
            <div className="mt-1 space-y-1">
              <div className="h-1.5 w-4/5 rounded bg-slate-200" />
              <div className="h-1.5 w-3/5 rounded bg-slate-100" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
});

/**
 * Framed A4 thumbnail. Uses a lightweight memoized CSS mini-sheet for dashboard cards
 * (eliminating per-card ResizeObserver + 10-pass layout font solvers), reserving the full
 * `ResumeRenderer` only when `eagerFullRender` is explicitly requested.
 */
export const ResumeThumbnail = memo(function ResumeThumbnail({
  templateId,
  spacingMode,
  content,
  preview,
  eagerFullRender = false,
  className = "",
  paperClassName = "",
}: ResumeThumbnailProps) {
  const snippet = preview ?? snippetFromContent(content);

  return (
    <div
      className={`relative w-full overflow-hidden rounded-lg border border-border/80 bg-white shadow-sm dark:border-white/10 dark:bg-white dark:shadow-[0_14px_40px_-10px_rgba(0,0,0,0.75)] ${className}`}
    >
      <div className={`pointer-events-none select-none ${paperClassName}`}>
        {eagerFullRender && content ? (
          <LazyResumeRenderer
            templateId={templateId}
            spacingMode={spacingMode}
            content={content}
            interactiveLinks={false}
          />
        ) : (
          <LightweightResumeThumbnail snippet={snippet} />
        )}
      </div>
    </div>
  );
});
