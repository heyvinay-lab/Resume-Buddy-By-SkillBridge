import type { CSSProperties } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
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
  const accentColor =
    content.layout?.accent_color &&
    content.layout.accent_color !== DEFAULT_RESUME_LAYOUT.accent_color
      ? content.layout.accent_color
      : "#7f13ec";

  const isManual = spacingMode === "standard" || spacingMode === "relaxed";
  const fallbackMargin = `${layout.margin_mm}mm`;
  const fallbackFontSize = isManual ? `${layout.font_size}pt` : "10.5pt";

  const containerStyle = {
    "--resume-accent": accentColor,
    padding: `var(--rb-pad-top, ${fallbackMargin}) var(--rb-pad-right, ${fallbackMargin}) var(--rb-pad-bottom, ${fallbackMargin}) var(--rb-pad-left, ${fallbackMargin})`,
    fontSize: `var(--rb-body-size, ${fallbackFontSize})`,
    lineHeight: "var(--rb-line-height, 1.42)",
  } as CSSProperties;

  const headerStyle: CSSProperties = {
    paddingBottom: "calc(var(--rb-header-pad, 14px) * 0.72)",
    marginBottom: "var(--rb-header-pad, 14px)",
  };

  const nameStyle: CSSProperties = {
    fontSize: "calc(2.05 * var(--rb-body-size, 10.5pt) * var(--rb-heading-scale, 1.06))",
    lineHeight: 1.1,
    marginBottom: "4px",
  };

  const sectionHeadingStyle: CSSProperties = {
    fontSize: "calc(0.92 * var(--rb-body-size, 10.5pt) * var(--rb-heading-scale, 1.06))",
    marginBottom: "var(--rb-heading-gap, 6px)",
    paddingBottom: "3px",
  };

  const entryHeadingStyle: CSSProperties = {
    fontSize: "calc(1.04 * var(--rb-body-size, 10.5pt))",
    lineHeight: 1.28,
  };

  const metaStyle: CSSProperties = {
    fontSize: "calc(0.9 * var(--rb-body-size, 10.5pt))",
    lineHeight: "var(--rb-line-height, 1.42)",
  };

  const bodyTextStyle: CSSProperties = {
    fontSize: "var(--rb-body-size, 10.5pt)",
    lineHeight: "var(--rb-line-height, 1.42)",
  };

  const entryBlockStyle: CSSProperties = {
    marginBottom: "var(--rb-item-gap, 10px)",
  };

  const bulletListStyle: CSSProperties = {
    gap: "var(--rb-bullet-gap, 3px)",
  };

  const chipStyle: CSSProperties = {
    fontSize: "calc(0.86 * var(--rb-body-size, 10.5pt))",
    padding: "2px 7px",
  };

  const visibleExperience = content.experience.filter((item) => item.metadata?.visible !== false);
  const visibleProjects = content.projects.filter((item) => item.metadata?.visible !== false);
  const visibleEducation = content.education.filter((item) => item.metadata?.visible !== false);
  const visibleSkills = content.skills.filter((item) => item.metadata?.visible !== false);
  const visibleCertifications = content.certifications.filter((item) => item.metadata?.visible !== false);
  const visibleAchievements = content.achievements.filter((item) => item.metadata?.visible !== false);
  const visibleLanguages = content.languages.filter((lang) => lang.name);

  return (
    <article
      data-template="portfolio-v1"
      data-spacing={spacingMode}
      data-typeface={layout.font}
      data-multipage={multipage ? "true" : "false"}
      style={containerStyle}
      aria-label="Resume document"
      className="resume-container w-[794px] min-h-[1123px] shrink-0 bg-white font-display text-left text-gray-800 shadow-2xl [overflow-wrap:anywhere] dark:shadow-[0_14px_40px_-10px_rgba(0,0,0,0.75)] print:w-[210mm] print:shadow-none"
    >
      {/* Header */}
      <header
        style={headerStyle}
        className="flex flex-row items-start justify-between gap-3 border-b-2 border-slate-800"
      >
        <div className="min-w-0 flex-1">
          <h1
            style={nameStyle}
            className="font-bold uppercase tracking-wider text-slate-800"
          >
            {contact.full_name || "Your Name"}
          </h1>
          <div
            style={metaStyle}
            className="flex flex-wrap gap-x-4 gap-y-1 font-medium text-slate-600"
          >
            {contact.location ? (
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-[var(--resume-accent)]" />
                <span>{contact.location}</span>
              </div>
            ) : null}
            {contact.phone ? (
              <div className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 shrink-0 text-[var(--resume-accent)]" />
                <span>{contact.phone}</span>
              </div>
            ) : null}
            {contact.email ? (
              <div className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 shrink-0 text-[var(--resume-accent)]" />
                <span>{contact.email}</span>
              </div>
            ) : null}
          </div>
        </div>

        {qrUrl ? (
          <div className="ml-4 h-[74px] w-[74px] shrink-0 border border-[var(--resume-accent)]/25 bg-white p-1 print:h-[60px] print:w-[60px]">
            <QRCodeSVG
              value={qrUrl}
              size={66}
              level="M"
              fgColor="#1e293b"
              bgColor="#ffffff"
              title="Portfolio QR"
              className="h-full w-full"
            />
          </div>
        ) : null}
      </header>

      {/* Two-Column Body (63% Left / 37% Right) */}
      <div
        style={{ columnGap: "var(--rb-col-gap, 24px)" }}
        className="grid grid-cols-[minmax(0,63fr)_minmax(0,37fr)] items-start"
      >
        {/* Left Column (63%) */}
        <div
          data-rb-col="left"
          style={{ gap: "var(--rb-col1-gap, var(--rb-section-gap, 15px))" }}
          className="flex min-w-0 flex-col"
        >
          {!hidden.has("summary") && content.summary ? (
            <section>
              <h2
                style={sectionHeadingStyle}
                className="border-b border-gray-200 font-bold uppercase tracking-widest text-slate-800"
              >
                Professional Summary
              </h2>
              <p
                style={bodyTextStyle}
                className="whitespace-pre-wrap text-left text-gray-700"
              >
                {content.summary}
              </p>
            </section>
          ) : null}

          {!hidden.has("experience") && visibleExperience.length > 0 ? (
            <section>
              <h2
                style={sectionHeadingStyle}
                className="border-b border-gray-200 font-bold uppercase tracking-widest text-slate-800"
              >
                Professional Experience
              </h2>
              {visibleExperience.map((job) => {
                const dateLabel = formatDateRange(
                  job.start_date,
                  job.end_date,
                  job.is_current
                );
                return (
                  <div
                    key={job.id}
                    style={entryBlockStyle}
                    className="resume-entry-block last:!mb-0"
                  >
                    <h3
                      style={entryHeadingStyle}
                      className="font-bold text-black"
                    >
                      {job.title}
                    </h3>
                    <div
                      style={metaStyle}
                      className="mb-1 flex flex-wrap justify-between gap-x-2 font-medium text-slate-500"
                    >
                      <span>
                        {[job.subtitle, job.location].filter(Boolean).join(" • ")}
                      </span>
                      {dateLabel ? <span className="shrink-0">{dateLabel}</span> : null}
                    </div>
                    {job.bullets.length > 0 ? (
                      <ul
                        style={{ ...bulletListStyle, ...bodyTextStyle }}
                        className="ml-4 flex flex-col list-disc text-gray-700"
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
              <h2
                style={sectionHeadingStyle}
                className="border-b border-gray-200 font-bold uppercase tracking-widest text-slate-800"
              >
                Projects
              </h2>
              {visibleProjects.map((proj) => (
                <div
                  key={proj.id}
                  style={entryBlockStyle}
                  className="resume-entry-block last:!mb-0"
                >
                  <h3
                    style={entryHeadingStyle}
                    className="font-bold text-black"
                  >
                    {formatProjectHeading(proj.title, proj.subtitle)}
                    {proj.metadata.live_url ? (
                      interactiveLinks ? (
                        <a
                          href={safeResumeUrl(proj.metadata.live_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-1.5 text-xs text-[var(--resume-accent)] no-underline"
                        >
                          ↗
                        </a>
                      ) : (
                        <span className="ml-1.5 text-xs text-[var(--resume-accent)]">
                          ↗
                        </span>
                      )
                    ) : null}
                  </h3>
                  {proj.tags.length > 0 ? (
                    <p
                      style={metaStyle}
                      className="mb-1 font-medium text-slate-600"
                    >
                      {proj.tags.join(", ")}
                    </p>
                  ) : null}
                  {proj.bullets.length > 0 ? (
                    <ul
                      style={{ ...bulletListStyle, ...bodyTextStyle }}
                      className="ml-4 flex flex-col list-disc text-gray-700"
                    >
                      {proj.bullets.map((bullet, idx) =>
                        bullet ? <li key={idx}>{bullet}</li> : null
                      )}
                    </ul>
                  ) : null}
                </div>
              ))}
            </section>
          ) : null}

          {!hidden.has("education") && visibleEducation.length > 0 ? (
            <section>
              <h2
                style={sectionHeadingStyle}
                className="border-b border-gray-200 font-bold uppercase tracking-widest text-slate-800"
              >
                Education
              </h2>
              {visibleEducation.map((edu) => {
                const yearText =
                  edu.metadata.year_label ||
                  formatDateRange(edu.start_date, edu.end_date, edu.is_current);
                const detailLine = edu.metadata.gpa_or_score || edu.bullets[0];
                return (
                  <div
                    key={edu.id}
                    style={entryBlockStyle}
                    className="resume-entry-block last:!mb-0"
                  >
                    <h3
                      style={entryHeadingStyle}
                      className="font-bold text-black"
                    >
                      {edu.title}
                    </h3>
                    {edu.subtitle ? (
                      <div
                        style={metaStyle}
                        className="font-semibold text-slate-800"
                      >
                        {edu.subtitle}
                      </div>
                    ) : null}
                    {detailLine ? (
                      <div style={metaStyle} className="text-slate-600">
                        {detailLine}
                      </div>
                    ) : null}
                    {yearText ? (
                      <div style={metaStyle} className="italic text-slate-500">
                        {yearText}
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </section>
          ) : null}
        </div>

        {/* Right Column (37%) */}
        <div
          data-rb-col="right"
          style={{ gap: "var(--rb-col2-gap, var(--rb-section-gap, 15px))" }}
          className="flex min-w-0 flex-col"
        >
          {!hidden.has("skills") && visibleSkills.length > 0 ? (
            <section>
              <h2
                style={sectionHeadingStyle}
                className="border-b border-gray-200 font-bold uppercase tracking-widest text-slate-800"
              >
                Technical Skills
              </h2>
              {visibleSkills.map((cat) => (
                <div
                  key={cat.id}
                  style={entryBlockStyle}
                  className="resume-entry-block last:!mb-0"
                >
                  <span
                    style={metaStyle}
                    className="mb-1 block font-bold text-[var(--resume-accent)]"
                  >
                    {cat.title}
                  </span>
                  <div
                    style={{ columnGap: "6px", rowGap: "var(--rb-bullet-gap, 4px)" }}
                    className="flex flex-wrap"
                  >
                    {cat.tags.map((skill) => (
                      <span
                        key={skill}
                        style={chipStyle}
                        className="h-fit rounded border border-slate-200 bg-slate-100 font-medium leading-none text-slate-700"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ) : null}

          {!hidden.has("certifications") && visibleCertifications.length > 0 ? (
            <section>
              <h2
                style={sectionHeadingStyle}
                className="border-b border-gray-200 font-bold uppercase tracking-widest text-slate-800"
              >
                Certifications
              </h2>
              {visibleCertifications.map((cert) => (
                <div
                  key={cert.id}
                  style={entryBlockStyle}
                  className="resume-entry-block last:!mb-0"
                >
                  <h3
                    style={entryHeadingStyle}
                    className="font-bold text-black"
                  >
                    {cert.title}
                  </h3>
                  {cert.subtitle ? (
                    <div
                      style={metaStyle}
                      className="font-semibold text-slate-800"
                    >
                      {cert.subtitle}
                    </div>
                  ) : null}
                  {cert.bullets.length > 0 ? (
                    <ul
                      style={{ ...bulletListStyle, ...bodyTextStyle }}
                      className="ml-4 mt-1 flex flex-col list-disc text-gray-700"
                    >
                      {cert.bullets.map((b, idx) =>
                        b ? <li key={idx}>{b}</li> : null
                      )}
                    </ul>
                  ) : null}
                </div>
              ))}
            </section>
          ) : null}

          {!hidden.has("achievements") && visibleAchievements.length > 0 ? (
            <section>
              <h2
                style={sectionHeadingStyle}
                className="border-b border-gray-200 font-bold uppercase tracking-widest text-slate-800"
              >
                Achievements
              </h2>
              {visibleAchievements.map((ach) => (
                <div
                  key={ach.id}
                  style={entryBlockStyle}
                  className="resume-entry-block last:!mb-0"
                >
                  <h3
                    style={entryHeadingStyle}
                    className="font-bold text-black"
                  >
                    {ach.title}
                  </h3>
                  {ach.subtitle ? (
                    <div style={metaStyle} className="text-slate-600">
                      {ach.subtitle}
                    </div>
                  ) : null}
                  {ach.bullets.length > 0 ? (
                    <ul
                      style={{ ...bulletListStyle, ...bodyTextStyle }}
                      className="ml-4 mt-0.5 flex flex-col list-disc text-gray-700"
                    >
                      {ach.bullets.map((b, idx) =>
                        b ? <li key={idx}>{b}</li> : null
                      )}
                    </ul>
                  ) : null}
                </div>
              ))}
            </section>
          ) : null}

          {!hidden.has("languages") && visibleLanguages.length > 0 ? (
            <section>
              <h2
                style={sectionHeadingStyle}
                className="border-b border-gray-200 font-bold uppercase tracking-widest text-slate-800"
              >
                Languages
              </h2>
              <div
                style={{ columnGap: "6px", rowGap: "var(--rb-bullet-gap, 4px)" }}
                className="flex flex-wrap"
              >
                {visibleLanguages.map((lang, idx) => (
                  <span
                    key={`${lang.name}-${idx}`}
                    style={chipStyle}
                    className="rounded border border-slate-200 bg-slate-100 font-medium text-slate-700"
                  >
                    {lang.name} ({lang.proficiency})
                  </span>
                ))}
              </div>
            </section>
          ) : null}

          {contact.portfolio_url || contact.github_url || contact.linkedin_url ? (
            <section>
              <h2
                style={sectionHeadingStyle}
                className="border-b border-gray-200 font-bold uppercase tracking-widest text-slate-800"
              >
                Links
              </h2>
              <div
                style={{ ...metaStyle, gap: "var(--rb-bullet-gap, 4px)" }}
                className="flex min-w-0 flex-col"
              >
                {[contact.portfolio_url, contact.github_url, contact.linkedin_url]
                  .filter((raw): raw is string => Boolean(raw && safeResumeUrl(raw)))
                  .map((raw, idx) => {
                    const safe = safeResumeUrl(raw)!;
                    const label = formatLinkLabel(safe);
                    return interactiveLinks ? (
                      <a
                        key={`${idx}-${safe}`}
                        href={safe}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="max-w-full w-fit break-words border-b border-dotted border-[var(--resume-accent)] font-semibold text-[var(--resume-accent)] hover:opacity-80"
                      >
                        {label}
                      </a>
                    ) : (
                      <span
                        key={`${idx}-${safe}`}
                        className="max-w-full w-fit break-words border-b border-dotted border-[var(--resume-accent)] font-semibold text-[var(--resume-accent)]"
                      >
                        {label}
                      </span>
                    );
                  })}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </article>
  );
}
