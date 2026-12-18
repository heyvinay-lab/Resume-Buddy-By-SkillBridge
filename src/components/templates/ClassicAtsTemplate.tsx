import { Fragment, type CSSProperties } from "react";
import {
  collectSafeResumeLinks,
  formatProjectHeading,
  formatResumeDateRange,
} from "@/components/templates/formatters";
import { resolvePaperSize } from "@/lib/resume/auto-fit";
import { DEFAULT_RESUME_LAYOUT } from "@/lib/resume/document";
import { safeResumeUrl } from "@/lib/resume/links";
import type { SpacingMode, TailoredResumeContent } from "@/types/resume";

interface ClassicAtsTemplateProps {
  content: TailoredResumeContent;
  spacingMode: SpacingMode;
  interactiveLinks?: boolean;
  multipage?: boolean;
}

export function ClassicAtsTemplate({
  content,
  spacingMode,
  interactiveLinks = true,
  multipage = false,
}: ClassicAtsTemplateProps) {
  const layout = content.layout ?? DEFAULT_RESUME_LAYOUT;
  const hidden = new Set(layout.hidden_sections ?? []);
  const paperSize = resolvePaperSize(layout);
  const { contact } = content;

  const isManual = spacingMode === "standard" || spacingMode === "relaxed";
  const fallbackPad = `${Math.round(layout.margin_mm * (96 / 25.4))}px`;
  const fallbackBaseFont = isManual ? `${layout.font_size}pt` : "10.5pt";

  const accentColor =
    content.layout?.accent_color &&
    content.layout.accent_color !== DEFAULT_RESUME_LAYOUT.accent_color
      ? content.layout.accent_color
      : "#0f172a";

  const containerStyle = {
    "--resume-accent": accentColor,
    "--rb-base-font": fallbackBaseFont,
  } as CSSProperties;

  const measureStyle: CSSProperties = {
    padding: `var(--rb-page-pad-y, ${isManual ? fallbackPad : "32px"}) var(--rb-page-pad-x, ${isManual ? fallbackPad : "34px"})`,
    fontSize: "calc(var(--rb-base-font, 10.5pt) * var(--rb-font-scale, 1))",
    lineHeight: "var(--rb-line-height, 1.42)",
    gap: "var(--rb-section-gap, 16px)",
  };

  const headerStyle: CSSProperties = {
    paddingBottom:
      "calc(var(--rb-header-gap, var(--rb-header-pad, 16px)) * 0.72)",
  };

  const nameStyle: CSSProperties = {
    fontSize: "calc(2.0em * var(--rb-heading-scale, 1.06))",
    lineHeight: 1.12,
  };

  const sectionHeadingStyle: CSSProperties = {
    fontSize: "calc(0.96em * var(--rb-heading-scale, 1.06))",
    marginBottom: "var(--rb-heading-gap, 6px)",
    paddingBottom: "0.18em",
  };

  const entryHeadingStyle: CSSProperties = {
    fontSize: "1em",
  };

  const metaStyle: CSSProperties = {
    fontSize: "0.9em",
    lineHeight: "var(--rb-line-height, 1.42)",
  };

  const bodyTextStyle: CSSProperties = {
    fontSize: "1em",
    lineHeight: "var(--rb-line-height, 1.42)",
  };

  const itemStackStyle: CSSProperties = {
    gap: "var(--rb-item-gap, 10px)",
  };

  const bulletListStyle: CSSProperties = {
    gap: "var(--rb-bullet-gap, 4px)",
    marginTop: "calc(var(--rb-bullet-gap, 4px) * 0.55)",
  };

  const skillListStyle: CSSProperties = {
    gap: "var(--rb-skill-gap, 6px)",
  };

  const links = collectSafeResumeLinks(contact);
  const contactTextParts = [
    contact.location?.trim(),
    contact.phone?.trim(),
    contact.email?.trim(),
  ].filter((val): val is string => Boolean(val));

  const visibleSkills = content.skills.filter(
    (item) => item.metadata?.visible !== false
  );
  const visibleExperience = content.experience.filter(
    (item) => item.metadata?.visible !== false
  );
  const visibleProjects = content.projects.filter(
    (item) => item.metadata?.visible !== false
  );
  const visibleEducation = content.education.filter(
    (item) => item.metadata?.visible !== false
  );
  const visibleCertifications = content.certifications.filter(
    (item) => item.metadata?.visible !== false
  );
  const visibleAchievements = content.achievements.filter(
    (item) => item.metadata?.visible !== false
  );
  const visibleLanguages = content.languages.filter((l) => l.name);

  return (
    <article
      data-template="classic-ats"
      data-paper={paperSize}
      data-spacing={spacingMode}
      data-typeface={layout.font}
      data-multipage={multipage ? "true" : "false"}
      style={containerStyle}
      aria-label="Resume document"
      className="resume-container resume-page-sheet flex shrink-0 flex-col bg-white font-sans text-left text-slate-900 shadow-2xl [overflow-wrap:anywhere] dark:shadow-[0_14px_40px_-10px_rgba(0,0,0,0.75)] print:min-h-0 print:shadow-none"
    >
      <div
        className="resume-content-measure flex w-full flex-col"
        style={measureStyle}
      >
        <header
          style={{ ...headerStyle, borderColor: accentColor }}
          className="border-b-2 text-center"
        >
          <h1 style={nameStyle} className="font-bold tracking-tight text-slate-950">
            {contact.full_name || "Your Name"}
          </h1>
          {contactTextParts.length > 0 || links.length > 0 ? (
            <address
              style={{
                ...metaStyle,
                marginTop: "calc(var(--rb-bullet-gap, 4px) * 0.75)",
              }}
              className="not-italic font-medium text-slate-700"
            >
              {contactTextParts.map((part, idx) => (
                <Fragment key={`${part}-${idx}`}>
                  {idx > 0 ? <span className="mx-2 text-slate-400">•</span> : null}
                  <span>{part}</span>
                </Fragment>
              ))}
              {links.map((item, idx) => (
                <Fragment key={`${item.url}-${idx}`}>
                  {contactTextParts.length > 0 || idx > 0 ? (
                    <span className="mx-2 text-slate-400">•</span>
                  ) : null}
                  {interactiveLinks ? (
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-slate-800 underline decoration-slate-300 underline-offset-2 hover:text-black"
                    >
                      {item.display}
                    </a>
                  ) : (
                    <span>{item.display}</span>
                  )}
                </Fragment>
              ))}
            </address>
          ) : null}
        </header>

        {!hidden.has("summary") && content.summary ? (
          <section>
            <h2
              style={sectionHeadingStyle}
              className="border-b border-slate-300 font-bold uppercase tracking-wider text-slate-900"
            >
              Summary
            </h2>
            <p style={bodyTextStyle} className="whitespace-pre-wrap text-slate-800">
              {content.summary}
            </p>
          </section>
        ) : null}

        {!hidden.has("skills") && visibleSkills.length > 0 ? (
          <section>
            <h2
              style={sectionHeadingStyle}
              className="border-b border-slate-300 font-bold uppercase tracking-wider text-slate-900"
            >
              Technical Skills
            </h2>
            <div
              style={{ ...skillListStyle, ...bodyTextStyle }}
              className="flex flex-col text-slate-800"
            >
              {visibleSkills.map((cat) => (
                <p key={cat.id}>
                  <strong className="font-semibold text-slate-950">
                    {cat.title}:
                  </strong>{" "}
                  {cat.tags.join(", ")}
                </p>
              ))}
            </div>
          </section>
        ) : null}

        {!hidden.has("experience") && visibleExperience.length > 0 ? (
          <section>
            <h2
              style={sectionHeadingStyle}
              className="border-b border-slate-300 font-bold uppercase tracking-wider text-slate-900"
            >
              Experience
            </h2>
            <div style={itemStackStyle} className="flex flex-col">
              {visibleExperience.map((job) => {
                const dateLabel = formatResumeDateRange(job);
                const roleLine = [job.title, job.subtitle]
                  .filter(Boolean)
                  .join(" — ");
                const headingLine = job.location
                  ? [roleLine, job.location].filter(Boolean).join(", ")
                  : roleLine;
                return (
                  <div key={job.id} className="resume-entry-block">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3
                        style={entryHeadingStyle}
                        className="font-bold text-slate-950"
                      >
                        {headingLine}
                      </h3>
                      {dateLabel ? (
                        <span
                          style={metaStyle}
                          className="shrink-0 font-medium tabular-nums text-slate-600"
                        >
                          {dateLabel}
                        </span>
                      ) : null}
                    </div>
                    {job.bullets.length > 0 ? (
                      <ul
                        style={{ ...bulletListStyle, ...bodyTextStyle }}
                        className="ml-4 flex list-disc flex-col text-slate-800"
                      >
                        {job.bullets.map((b, idx) =>
                          b ? <li key={idx}>{b}</li> : null
                        )}
                      </ul>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {!hidden.has("projects") && visibleProjects.length > 0 ? (
          <section>
            <h2
              style={sectionHeadingStyle}
              className="border-b border-slate-300 font-bold uppercase tracking-wider text-slate-900"
            >
              Projects
            </h2>
            <div style={itemStackStyle} className="flex flex-col">
              {visibleProjects.map((proj) => {
                const dateLabel = formatResumeDateRange(proj);
                const liveHref = safeResumeUrl(
                  proj.metadata.live_url || proj.metadata.github_url
                );
                return (
                  <div key={proj.id} className="resume-entry-block">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3
                        style={entryHeadingStyle}
                        className="font-bold text-slate-950"
                      >
                        {interactiveLinks && liveHref ? (
                          <a
                            href={liveHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="underline decoration-slate-300 underline-offset-2 hover:text-black"
                          >
                            {formatProjectHeading(proj.title, proj.subtitle)}
                          </a>
                        ) : (
                          formatProjectHeading(proj.title, proj.subtitle)
                        )}
                        {proj.tags.length > 0 ? (
                          <span className="font-normal text-slate-600">
                            {" "}
                            | {proj.tags.join(", ")}
                          </span>
                        ) : null}
                      </h3>
                      {dateLabel ? (
                        <span
                          style={metaStyle}
                          className="shrink-0 font-medium tabular-nums text-slate-600"
                        >
                          {dateLabel}
                        </span>
                      ) : null}
                    </div>
                    {proj.bullets.length > 0 ? (
                      <ul
                        style={{ ...bulletListStyle, ...bodyTextStyle }}
                        className="ml-4 flex list-disc flex-col text-slate-800"
                      >
                        {proj.bullets.map((b, idx) =>
                          b ? <li key={idx}>{b}</li> : null
                        )}
                      </ul>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {!hidden.has("education") && visibleEducation.length > 0 ? (
          <section>
            <h2
              style={sectionHeadingStyle}
              className="border-b border-slate-300 font-bold uppercase tracking-wider text-slate-900"
            >
              Education
            </h2>
            <div style={itemStackStyle} className="flex flex-col">
              {visibleEducation.map((edu) => {
                const dateLabel = formatResumeDateRange(edu);
                return (
                  <div
                    key={edu.id}
                    className="resume-entry-block flex items-baseline justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <h3
                        style={entryHeadingStyle}
                        className="font-bold text-slate-950"
                      >
                        {edu.title}
                      </h3>
                      <p style={bodyTextStyle} className="text-slate-700">
                        {[
                          edu.subtitle,
                          edu.location,
                          edu.metadata.gpa_or_score || edu.bullets[0],
                        ]
                          .filter(Boolean)
                          .join(" — ")}
                      </p>
                    </div>
                    {dateLabel ? (
                      <span
                        style={metaStyle}
                        className="shrink-0 font-medium tabular-nums text-slate-600"
                      >
                        {dateLabel}
                      </span>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>
        ) : null}

        {!hidden.has("certifications") && visibleCertifications.length > 0 ? (
          <section>
            <h2
              style={sectionHeadingStyle}
              className="border-b border-slate-300 font-bold uppercase tracking-wider text-slate-900"
            >
              Certifications
            </h2>
            <ul
              style={{ ...bulletListStyle, ...bodyTextStyle }}
              className="ml-4 flex list-disc flex-col text-slate-800"
            >
              {visibleCertifications.map((item) => {
                const certDate = formatResumeDateRange(item);
                return (
                  <li key={item.id}>
                    <strong className="font-semibold text-slate-950">
                      {item.title}
                    </strong>
                    {item.subtitle ? ` (${item.subtitle})` : ""}
                    {certDate ? ` · ${certDate}` : ""}
                    {item.metadata.credential_id
                      ? ` · ID: ${item.metadata.credential_id}`
                      : ""}
                    {item.bullets.length > 0
                      ? ` — ${item.bullets.join("; ")}`
                      : ""}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {!hidden.has("achievements") && visibleAchievements.length > 0 ? (
          <section>
            <h2
              style={sectionHeadingStyle}
              className="border-b border-slate-300 font-bold uppercase tracking-wider text-slate-900"
            >
              Achievements
            </h2>
            <ul
              style={{ ...bulletListStyle, ...bodyTextStyle }}
              className="ml-4 flex list-disc flex-col text-slate-800"
            >
              {visibleAchievements.map((item) => {
                const achDate = formatResumeDateRange(item);
                return (
                  <li key={item.id}>
                    <strong className="font-semibold text-slate-950">
                      {item.title}
                    </strong>
                    {item.subtitle ? ` (${item.subtitle})` : ""}
                    {achDate ? ` · ${achDate}` : ""}
                    {item.bullets.length > 0
                      ? ` — ${item.bullets.join("; ")}`
                      : ""}
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}

        {!hidden.has("languages") && visibleLanguages.length > 0 ? (
          <section>
            <h2
              style={sectionHeadingStyle}
              className="border-b border-slate-300 font-bold uppercase tracking-wider text-slate-900"
            >
              Languages
            </h2>
            <p style={bodyTextStyle} className="text-slate-800">
              {visibleLanguages
                .map((l) =>
                  l.proficiency ? `${l.name} (${l.proficiency})` : l.name
                )
                .join("  •  ")}
            </p>
          </section>
        ) : null}
      </div>
    </article>
  );
}
