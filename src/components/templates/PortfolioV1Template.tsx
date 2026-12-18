import type { CSSProperties } from "react";
import { ArrowUpRight, Code2, Globe, Link2, Mail, MapPin, Phone } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { formatProjectHeading } from "@/components/templates/formatters";
import { DEFAULT_RESUME_LAYOUT } from "@/lib/resume/document";
import { formatLinkLabel, safeResumeUrl } from "@/lib/resume/links";
import type { SpacingMode, TailoredResumeContent } from "@/types/resume";

interface PortfolioV1TemplateProps {
  content: TailoredResumeContent;
  spacingMode: SpacingMode;
  interactiveLinks?: boolean;
  multipage?: boolean;
}

function formatDateRange(
  startDate: string | null,
  endDate: string | null,
  isCurrent: boolean
): string {
  if (!startDate && !endDate && !isCurrent) return "";
  if (startDate && isCurrent) return `${startDate} – Present`;
  if (startDate && endDate) return `${startDate} – ${endDate}`;
  return startDate ?? endDate ?? "";
}

function SectionHeading({
  title,
  style,
}: {
  title: string;
  style: CSSProperties;
}) {
  return (
    <h2
      style={style}
      className="border-b border-slate-200 font-bold uppercase tracking-[0.09em] text-slate-900"
    >
      <span className="-mb-[1px] inline-block border-b-2 border-[var(--resume-accent)] pb-[0.22em]">
        {title}
      </span>
    </h2>
  );
}

function renderLinkIcon(url: string) {
  const lower = url.toLowerCase();
  if (lower.includes("github.com") || lower.includes("gitlab.com")) {
    return <Code2 className="h-[0.9em] w-[0.9em] shrink-0 text-[var(--resume-accent)]" />;
  }
  if (lower.includes("linkedin.com")) {
    return <Link2 className="h-[0.9em] w-[0.9em] shrink-0 text-[var(--resume-accent)]" />;
  }
  return <Globe className="h-[0.9em] w-[0.9em] shrink-0 text-[var(--resume-accent)]" />;
}

export function PortfolioV1Template({
  content,
  spacingMode,
  interactiveLinks = true,
  multipage = false,
}: PortfolioV1TemplateProps) {
  const layout = content.layout ?? DEFAULT_RESUME_LAYOUT;
  const hidden = new Set(layout.hidden_sections ?? []);
  const { contact } = content;
  const qrUrl = safeResumeUrl(
    content.qr_target_url || contact.portfolio_url || contact.linkedin_url
  );
  const accentColor = content.layout?.accent_color || DEFAULT_RESUME_LAYOUT.accent_color;

  const isManual = spacingMode === "standard" || spacingMode === "relaxed";
  const fallbackPad = `${Math.round(layout.margin_mm * (96 / 25.4))}px`;
  const fallbackBaseFont = isManual ? `${layout.font_size}pt` : "10.5pt";

  const containerStyle = {
    "--resume-accent": accentColor,
    "--rb-base-font": fallbackBaseFont,
  } as CSSProperties;

  const measureStyle: CSSProperties = {
    padding: `var(--rb-page-pad-y, ${isManual ? fallbackPad : "32px"}) var(--rb-page-pad-x, ${isManual ? fallbackPad : "34px"})`,
    fontSize: "calc(var(--rb-base-font, 10.5pt) * var(--rb-font-scale, 1))",
    lineHeight: "var(--rb-line-height, 1.42)",
  };

  const headerStyle: CSSProperties = {
    paddingBottom: "calc(var(--rb-header-gap, var(--rb-header-pad, 16px)) * 0.72)",
    marginBottom: "var(--rb-header-gap, var(--rb-header-pad, 16px))",
  };

  const nameStyle: CSSProperties = {
    fontSize: "calc(2.05em * var(--rb-heading-scale, 1.06))",
    lineHeight: 1.08,
    marginBottom: "0.3em",
  };

  const sectionHeadingStyle: CSSProperties = {
    fontSize: "calc(0.9em * var(--rb-heading-scale, 1.06))",
    marginBottom: "var(--rb-heading-gap, 7px)",
  };

  const entryHeadingStyle: CSSProperties = {
    fontSize: "1.03em",
    lineHeight: 1.28,
  };

  const metaStyle: CSSProperties = {
    fontSize: "0.9em",
    lineHeight: "var(--rb-line-height, 1.42)",
  };

  const bodyTextStyle: CSSProperties = {
    fontSize: "1em",
    lineHeight: "var(--rb-line-height, 1.42)",
  };

  const entryBlockStyle: CSSProperties = {
    marginBottom: "var(--rb-item-gap, 10px)",
  };

  const bulletListStyle: CSSProperties = {
    gap: "var(--rb-bullet-gap, 4px)",
    marginTop: "calc(var(--rb-bullet-gap, 4px) * 0.65)",
  };

  const skillRowStyle: CSSProperties = {
    gap: "var(--rb-skill-gap, 6px)",
  };

  const chipStyle: CSSProperties = {
    fontSize: "0.86em",
    padding: "0.2em 0.56em",
  };

  const visibleExperience = content.experience.filter(
    (item) => item.metadata?.visible !== false
  );
  const visibleProjects = content.projects.filter(
    (item) => item.metadata?.visible !== false
  );
  const visibleEducation = content.education.filter(
    (item) => item.metadata?.visible !== false
  );
  const visibleSkills = content.skills.filter(
    (item) => item.metadata?.visible !== false
  );
  const visibleCertifications = content.certifications.filter(
    (item) => item.metadata?.visible !== false
  );
  const visibleAchievements = content.achievements.filter(
    (item) => item.metadata?.visible !== false
  );
  const visibleLanguages = content.languages.filter((lang) => lang.name);
  const visibleLinks = [
    contact.portfolio_url,
    contact.github_url,
    contact.linkedin_url,
  ].filter((raw): raw is string => Boolean(raw && safeResumeUrl(raw)));

  const hasLeftColumn =
    (!hidden.has("summary") && Boolean(content.summary)) ||
    (!hidden.has("experience") && visibleExperience.length > 0) ||
    (!hidden.has("projects") && visibleProjects.length > 0) ||
    (!hidden.has("education") && visibleEducation.length > 0);

  const hasRightColumn =
    (!hidden.has("skills") && visibleSkills.length > 0) ||
    (!hidden.has("certifications") && visibleCertifications.length > 0) ||
    (!hidden.has("achievements") && visibleAchievements.length > 0) ||
    (!hidden.has("languages") && visibleLanguages.length > 0) ||
    visibleLinks.length > 0;

  return (
    <article
      data-template="portfolio-v1"
      data-spacing={spacingMode}
      data-typeface={layout.font}
      data-multipage={multipage ? "true" : "false"}
      style={containerStyle}
      aria-label="Resume document"
      className="resume-container resume-page-sheet w-[794px] min-h-[1122px] shrink-0 bg-white font-display text-left text-slate-800 shadow-2xl [overflow-wrap:anywhere] dark:shadow-[0_14px_40px_-10px_rgba(0,0,0,0.75)] print:w-[210mm] print:min-h-0 print:shadow-none"
    >
      <div
        className="resume-content-measure flex w-full flex-col"
        style={measureStyle}
      >
        {/* Header */}
        <header
          style={headerStyle}
          className="flex flex-row items-center justify-between gap-4 border-b-2 border-slate-900"
        >
          <div className="min-w-0 flex-1">
            <h1
              style={nameStyle}
              className="font-bold uppercase tracking-[0.03em] text-slate-900"
            >
              {contact.full_name || "Your Name"}
            </h1>
            <div
              style={{
                ...metaStyle,
                columnGap: "1.2em",
                rowGap: "calc(var(--rb-bullet-gap, 4px) * 0.75)",
              }}
              className="flex flex-wrap items-center font-medium text-slate-600"
            >
              {contact.location ? (
                <div className="flex items-center gap-[0.35em]">
                  <MapPin className="h-[0.95em] w-[0.95em] shrink-0 text-[var(--resume-accent)]" />
                  <span>{contact.location}</span>
                </div>
              ) : null}
              {contact.phone ? (
                <div className="flex items-center gap-[0.35em]">
                  <Phone className="h-[0.95em] w-[0.95em] shrink-0 text-[var(--resume-accent)]" />
                  <span className="tabular-nums">{contact.phone}</span>
                </div>
              ) : null}
              {contact.email ? (
                <div className="flex items-center gap-[0.35em]">
                  <Mail className="h-[0.95em] w-[0.95em] shrink-0 text-[var(--resume-accent)]" />
                  <span>{contact.email}</span>
                </div>
              ) : null}
            </div>
          </div>

          {qrUrl ? (
            <div className="ml-2 shrink-0 rounded-md border border-slate-200 bg-white p-1.5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] print:p-1 print:shadow-none">
              <QRCodeSVG
                value={qrUrl}
                size={56}
                level="M"
                fgColor="#0f172a"
                bgColor="#ffffff"
                title="Portfolio QR"
                className="block h-[56px] w-[56px] print:h-[48px] print:w-[48px]"
              />
            </div>
          ) : null}
        </header>

        {/* Two-Column Body (62% Left / 38% Right with centered hairline rule) */}
        <div
          style={{
            columnGap: hasLeftColumn && hasRightColumn
              ? "calc(var(--rb-col-gap, 24px) * 0.55)"
              : undefined,
          }}
          className={
            hasLeftColumn && hasRightColumn
              ? "grid grid-cols-[minmax(0,62fr)_minmax(0,38fr)] items-stretch"
              : "grid grid-cols-1 items-start"
          }
        >
          {/* Left Column (62%) */}
          {hasLeftColumn ? (
            <div className="min-w-0">
              <div
                data-rb-col={hasRightColumn ? "left" : undefined}
                style={{ gap: "var(--rb-col1-gap, var(--rb-section-gap, 16px))" }}
                className="flex min-w-0 flex-col"
              >
              {!hidden.has("summary") && content.summary ? (
                <section>
                  <SectionHeading
                    title="Professional Summary"
                    style={sectionHeadingStyle}
                  />
                  <p
                    style={bodyTextStyle}
                    className="whitespace-pre-wrap text-left text-slate-700"
                  >
                    {content.summary}
                  </p>
                </section>
              ) : null}

              {!hidden.has("experience") && visibleExperience.length > 0 ? (
                <section>
                  <SectionHeading
                    title="Professional Experience"
                    style={sectionHeadingStyle}
                  />
                  {visibleExperience.map((job) => {
                    const dateLabel = formatDateRange(
                      job.start_date,
                      job.end_date,
                      job.is_current
                    );
                    const subMeta = [job.subtitle, job.location]
                      .filter(Boolean)
                      .join(" · ");
                    return (
                      <div
                        key={job.id}
                        style={entryBlockStyle}
                        className="resume-entry-block last:!mb-0"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                          <h3
                            style={entryHeadingStyle}
                            className="font-bold text-slate-900"
                          >
                            {job.title}
                          </h3>
                          {dateLabel ? (
                            <span
                              style={metaStyle}
                              className="shrink-0 font-medium tabular-nums text-slate-500"
                            >
                              {dateLabel}
                            </span>
                          ) : null}
                        </div>
                        {subMeta ? (
                          <div
                            style={{
                              ...metaStyle,
                              marginBottom: "calc(var(--rb-bullet-gap, 4px) * 0.65)",
                            }}
                            className="font-semibold text-slate-600"
                          >
                            {subMeta}
                          </div>
                        ) : null}
                        {job.bullets.length > 0 ? (
                          <ul
                            style={{ ...bulletListStyle, ...bodyTextStyle }}
                            className="ml-4 flex list-disc flex-col text-slate-700 marker:text-slate-400"
                          >
                            {job.bullets.map((point, idx) =>
                              point ? <li key={idx}>{point}</li> : null
                            )}
                          </ul>
                        ) : null}
                      </div>
                    );
                  })}
                </section>
              ) : null}

              {!hidden.has("projects") && visibleProjects.length > 0 ? (
                <section>
                  <SectionHeading title="Projects" style={sectionHeadingStyle} />
                  {visibleProjects.map((proj) => {
                    const dateLabel = formatDateRange(
                      proj.start_date,
                      proj.end_date,
                      proj.is_current
                    );
                    const liveHref = safeResumeUrl(proj.metadata.live_url);
                    return (
                      <div
                        key={proj.id}
                        style={entryBlockStyle}
                        className="resume-entry-block last:!mb-0"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                          <h3
                            style={entryHeadingStyle}
                            className="font-bold text-slate-900"
                          >
                            {formatProjectHeading(proj.title, proj.subtitle)}
                            {liveHref ? (
                              interactiveLinks ? (
                                <a
                                  href={liveHref}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="ml-1 inline-flex items-center align-baseline text-[var(--resume-accent)] no-underline hover:opacity-75"
                                >
                                  <ArrowUpRight className="h-[0.9em] w-[0.9em]" />
                                </a>
                              ) : (
                                <span className="ml-1 inline-flex items-center align-baseline text-[var(--resume-accent)]">
                                  <ArrowUpRight className="h-[0.9em] w-[0.9em]" />
                                </span>
                              )
                            ) : null}
                          </h3>
                          {dateLabel ? (
                            <span
                              style={metaStyle}
                              className="shrink-0 font-medium tabular-nums text-slate-500"
                            >
                              {dateLabel}
                            </span>
                          ) : null}
                        </div>
                        {proj.tags.length > 0 ? (
                          <p
                            style={{
                              ...metaStyle,
                              marginBottom: "calc(var(--rb-bullet-gap, 4px) * 0.65)",
                            }}
                            className="font-medium text-slate-500"
                          >
                            {proj.tags.join(" · ")}
                          </p>
                        ) : null}
                        {proj.bullets.length > 0 ? (
                          <ul
                            style={{ ...bulletListStyle, ...bodyTextStyle }}
                            className="ml-4 flex list-disc flex-col text-slate-700 marker:text-slate-400"
                          >
                            {proj.bullets.map((bullet, idx) =>
                              bullet ? <li key={idx}>{bullet}</li> : null
                            )}
                          </ul>
                        ) : null}
                      </div>
                    );
                  })}
                </section>
              ) : null}

              {!hidden.has("education") && visibleEducation.length > 0 ? (
                <section>
                  <SectionHeading title="Education" style={sectionHeadingStyle} />
                  {visibleEducation.map((edu) => {
                    const yearText =
                      edu.metadata.year_label ||
                      formatDateRange(
                        edu.start_date,
                        edu.end_date,
                        edu.is_current
                      );
                    const detailLine =
                      edu.metadata.gpa_or_score || edu.bullets[0];
                    return (
                      <div
                        key={edu.id}
                        style={entryBlockStyle}
                        className="resume-entry-block last:!mb-0"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
                          <h3
                            style={entryHeadingStyle}
                            className="font-bold text-slate-900"
                          >
                            {edu.title}
                          </h3>
                          {yearText ? (
                            <span
                              style={metaStyle}
                              className="shrink-0 font-medium tabular-nums text-slate-500"
                            >
                              {yearText}
                            </span>
                          ) : null}
                        </div>
                        {edu.subtitle || detailLine ? (
                          <div
                            style={metaStyle}
                            className="flex flex-wrap items-baseline justify-between gap-x-3 text-slate-600"
                          >
                            {edu.subtitle ? (
                              <span className="font-medium text-slate-700">
                                {edu.subtitle}
                              </span>
                            ) : (
                              <span />
                            )}
                            {detailLine ? (
                              <span className="shrink-0 font-medium tabular-nums text-slate-500">
                                {detailLine}
                              </span>
                            ) : null}
                          </div>
                        ) : null}
                      </div>
                    );
                  })}
                </section>
              ) : null}
              </div>
            </div>
          ) : null}

          {/* Right Column (38%) */}
          {hasRightColumn ? (
            <div
              style={{
                paddingLeft: hasLeftColumn
                  ? "calc(var(--rb-col-gap, 24px) * 0.55)"
                  : undefined,
              }}
              className={`min-w-0 ${
                hasLeftColumn ? "border-l border-slate-200/90" : ""
              }`}
            >
              <div
                data-rb-col={hasLeftColumn ? "right" : undefined}
                style={{ gap: "var(--rb-col2-gap, var(--rb-section-gap, 16px))" }}
                className="flex min-w-0 flex-col"
              >
              {!hidden.has("skills") && visibleSkills.length > 0 ? (
                <section>
                  <SectionHeading
                    title="Technical Skills"
                    style={sectionHeadingStyle}
                  />
                  {visibleSkills.map((cat) => (
                    <div
                      key={cat.id}
                      style={entryBlockStyle}
                      className="resume-entry-block last:!mb-0"
                    >
                      <span
                        style={{
                          ...metaStyle,
                          marginBottom: "calc(var(--rb-bullet-gap, 4px) * 0.7)",
                        }}
                        className="block font-semibold text-[var(--resume-accent)]"
                      >
                        {cat.title}
                      </span>
                      <div style={skillRowStyle} className="flex flex-wrap">
                        {cat.tags.map((skill) => (
                          <span
                            key={skill}
                            style={chipStyle}
                            className="h-fit rounded-[4px] border border-slate-200 bg-slate-50 font-medium leading-none text-slate-700"
                          >
                            {skill}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </section>
              ) : null}

              {!hidden.has("certifications") &&
              visibleCertifications.length > 0 ? (
                <section>
                  <SectionHeading
                    title="Certifications"
                    style={sectionHeadingStyle}
                  />
                  {visibleCertifications.map((cert) => {
                    const certDate = formatDateRange(
                      cert.start_date,
                      cert.end_date,
                      cert.is_current
                    );
                    return (
                      <div
                        key={cert.id}
                        style={entryBlockStyle}
                        className="resume-entry-block last:!mb-0"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                          <h3
                            style={entryHeadingStyle}
                            className="font-bold text-slate-900"
                          >
                            {cert.title}
                          </h3>
                          {certDate ? (
                            <span
                              style={metaStyle}
                              className="shrink-0 font-medium tabular-nums text-slate-500"
                            >
                              {certDate}
                            </span>
                          ) : null}
                        </div>
                        {cert.subtitle ? (
                          <div
                            style={metaStyle}
                            className="font-medium text-slate-600"
                          >
                            {cert.subtitle}
                          </div>
                        ) : null}
                        {cert.bullets.length > 0 ? (
                          <ul
                            style={{ ...bulletListStyle, ...bodyTextStyle }}
                            className="ml-3.5 flex list-disc flex-col text-slate-700 marker:text-slate-400"
                          >
                            {cert.bullets.map((b, idx) =>
                              b ? <li key={idx}>{b}</li> : null
                            )}
                          </ul>
                        ) : null}
                      </div>
                    );
                  })}
                </section>
              ) : null}

              {!hidden.has("achievements") &&
              visibleAchievements.length > 0 ? (
                <section>
                  <SectionHeading
                    title="Achievements"
                    style={sectionHeadingStyle}
                  />
                  {visibleAchievements.map((ach) => {
                    const achDate = formatDateRange(
                      ach.start_date,
                      ach.end_date,
                      ach.is_current
                    );
                    return (
                      <div
                        key={ach.id}
                        style={entryBlockStyle}
                        className="resume-entry-block last:!mb-0"
                      >
                        <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                          <h3
                            style={entryHeadingStyle}
                            className="font-bold text-slate-900"
                          >
                            {ach.title}
                          </h3>
                          {achDate ? (
                            <span
                              style={metaStyle}
                              className="shrink-0 font-medium tabular-nums text-slate-500"
                            >
                              {achDate}
                            </span>
                          ) : null}
                        </div>
                        {ach.subtitle ? (
                          <div style={metaStyle} className="font-medium text-slate-600">
                            {ach.subtitle}
                          </div>
                        ) : null}
                        {ach.bullets.length > 0 ? (
                          <ul
                            style={{ ...bulletListStyle, ...bodyTextStyle }}
                            className="ml-3.5 flex list-disc flex-col text-slate-700 marker:text-slate-400"
                          >
                            {ach.bullets.map((b, idx) =>
                              b ? <li key={idx}>{b}</li> : null
                            )}
                          </ul>
                        ) : null}
                      </div>
                    );
                  })}
                </section>
              ) : null}

              {!hidden.has("languages") && visibleLanguages.length > 0 ? (
                <section>
                  <SectionHeading title="Languages" style={sectionHeadingStyle} />
                  <div style={skillRowStyle} className="flex flex-wrap">
                    {visibleLanguages.map((lang, idx) => (
                      <span
                        key={`${lang.name}-${idx}`}
                        style={chipStyle}
                        className="rounded-[4px] border border-slate-200 bg-slate-50 leading-none text-slate-700"
                      >
                        <span className="font-semibold text-slate-800">{lang.name}</span>
                        {lang.proficiency ? (
                          <span className="text-slate-500"> · {lang.proficiency}</span>
                        ) : null}
                      </span>
                    ))}
                  </div>
                </section>
              ) : null}

              {visibleLinks.length > 0 ? (
                <section>
                  <SectionHeading title="Links" style={sectionHeadingStyle} />
                  <div
                    style={{
                      ...metaStyle,
                      gap: "calc(var(--rb-bullet-gap, 4px) * 1.15)",
                    }}
                    className="flex min-w-0 flex-col"
                  >
                    {visibleLinks.map((raw, idx) => {
                      const safe = safeResumeUrl(raw)!;
                      const label = formatLinkLabel(safe);
                      return interactiveLinks ? (
                        <a
                          key={`${idx}-${safe}`}
                          href={safe}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex w-fit max-w-full items-center gap-[0.45em] font-medium text-slate-700 no-underline transition-colors hover:text-[var(--resume-accent)]"
                        >
                          {renderLinkIcon(safe)}
                          <span className="min-w-0 break-words">{label}</span>
                        </a>
                      ) : (
                        <span
                          key={`${idx}-${safe}`}
                          className="inline-flex w-fit max-w-full items-center gap-[0.45em] font-medium text-slate-700"
                        >
                          {renderLinkIcon(safe)}
                          <span className="min-w-0 break-words">{label}</span>
                        </span>
                      );
                    })}
                  </div>
                </section>
              ) : null}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
