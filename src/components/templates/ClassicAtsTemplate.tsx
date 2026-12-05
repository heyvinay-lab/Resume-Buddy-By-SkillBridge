import type { CSSProperties } from "react";
import { formatProjectHeading } from "@/components/templates/formatters";
import { DEFAULT_RESUME_LAYOUT } from "@/lib/resume/document";
import { formatLinkLabel, safeResumeUrl } from "@/lib/resume/links";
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
  multipage = false,
}: ClassicAtsTemplateProps) {
  const layout = content.layout ?? DEFAULT_RESUME_LAYOUT;
  const hidden = new Set(layout.hidden_sections ?? []);
  const { contact } = content;

  const isManual = spacingMode === "standard" || spacingMode === "relaxed";
  const fallbackMargin = `${layout.margin_mm}mm`;
  const fallbackFontSize = isManual ? `${layout.font_size}pt` : "10.5pt";

  const accentColor =
    content.layout?.accent_color &&
    content.layout.accent_color !== DEFAULT_RESUME_LAYOUT.accent_color
      ? content.layout.accent_color
      : "#0f172a";

  const containerStyle = {
    "--resume-accent": accentColor,
    padding: `var(--rb-pad-top, ${fallbackMargin}) var(--rb-pad-right, ${fallbackMargin}) var(--rb-pad-bottom, ${fallbackMargin}) var(--rb-pad-left, ${fallbackMargin})`,
    fontSize: `var(--rb-body-size, ${fallbackFontSize})`,
    lineHeight: "var(--rb-line-height, 1.42)",
    gap: "var(--rb-section-gap, 14px)",
  } as CSSProperties;

  const headerStyle: CSSProperties = {
    paddingBottom: "calc(var(--rb-header-pad, 14px) * 0.72)",
  };

  const nameStyle: CSSProperties = {
    fontSize: "calc(2.0 * var(--rb-body-size, 10.5pt) * var(--rb-heading-scale, 1.06))",
    lineHeight: 1.12,
  };

  const sectionHeadingStyle: CSSProperties = {
    fontSize: "calc(0.98 * var(--rb-body-size, 10.5pt) * var(--rb-heading-scale, 1.06))",
    marginBottom: "var(--rb-heading-gap, 6px)",
    paddingBottom: "2px",
  };

  const entryHeadingStyle: CSSProperties = {
    fontSize: "calc(1.0 * var(--rb-body-size, 10.5pt))",
  };

  const metaStyle: CSSProperties = {
    fontSize: "calc(0.9 * var(--rb-body-size, 10.5pt))",
    lineHeight: "var(--rb-line-height, 1.42)",
  };

  const bodyTextStyle: CSSProperties = {
    fontSize: "var(--rb-body-size, 10.5pt)",
    lineHeight: "var(--rb-line-height, 1.42)",
  };

  const itemStackStyle: CSSProperties = {
    gap: "var(--rb-item-gap, 10px)",
  };

  const bulletListStyle: CSSProperties = {
    gap: "var(--rb-bullet-gap, 3px)",
  };

  const safePortfolio = safeResumeUrl(contact.portfolio_url);
  const safeGithub = safeResumeUrl(contact.github_url);
  const safeLinkedin = safeResumeUrl(contact.linkedin_url);

  const contactLine = [
    contact.location,
    contact.phone,
    contact.email,
    safePortfolio ? formatLinkLabel(safePortfolio) : null,
    safeGithub ? formatLinkLabel(safeGithub) : null,
    safeLinkedin ? formatLinkLabel(safeLinkedin) : null,
  ]
    .filter(Boolean)
    .join("  •  ");

  const visibleSkills = content.skills.filter((item) => item.metadata?.visible !== false);
  const visibleExperience = content.experience.filter((item) => item.metadata?.visible !== false);
  const visibleProjects = content.projects.filter((item) => item.metadata?.visible !== false);
  const visibleEducation = content.education.filter((item) => item.metadata?.visible !== false);
  const visibleCertsAndAchievements = [
    ...(!hidden.has("certifications") ? content.certifications.filter((i) => i.metadata?.visible !== false) : []),
    ...(!hidden.has("achievements") ? content.achievements.filter((i) => i.metadata?.visible !== false) : []),
  ];
  const visibleLanguages = content.languages.filter((l) => l.name);

  return (
    <article
      data-template="classic-ats"
      data-spacing={spacingMode}
      data-typeface={layout.font}
      data-multipage={multipage ? "true" : "false"}
      style={containerStyle}
      aria-label="Resume document"
      className="resume-container flex w-[794px] min-h-[1123px] shrink-0 flex-col bg-white font-sans text-left text-slate-900 shadow-2xl [overflow-wrap:anywhere] dark:shadow-[0_14px_40px_-10px_rgba(0,0,0,0.75)] print:w-[210mm] print:shadow-none"
    >
      <header
        style={{ ...headerStyle, borderColor: accentColor }}
        className="border-b-2 text-center"
      >
        <h1 style={nameStyle} className="font-bold tracking-tight text-slate-950">
          {contact.full_name || "Your Name"}
        </h1>
        {contactLine ? (
          <p style={metaStyle} className="mt-1 font-medium text-slate-700">
            {contactLine}
          </p>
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
          <div style={{ ...bulletListStyle, ...bodyTextStyle }} className="flex flex-col text-slate-800">
            {visibleSkills.map((cat) => (
              <p key={cat.id}>
                <strong className="font-semibold text-slate-950">{cat.title}:</strong>{" "}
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
            {visibleExperience.map((job) => (
              <div key={job.id} className="resume-entry-block">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 style={entryHeadingStyle} className="font-bold text-slate-950">
                    {job.title}
                    {job.subtitle ? ` — ${job.subtitle}` : ""}
                  </h3>
                  <span style={metaStyle} className="shrink-0 text-slate-600">
                    {job.start_date
                      ? `${job.start_date} – ${job.is_current ? "Present" : job.end_date || ""}`
                      : ""}
                  </span>
                </div>
                {job.bullets.length > 0 ? (
                  <ul
                    style={{ ...bulletListStyle, ...bodyTextStyle }}
                    className="ml-4 mt-0.5 flex flex-col list-disc text-slate-800"
                  >
                    {job.bullets.map((b, idx) =>
                      b ? <li key={idx}>{b}</li> : null
                    )}
                  </ul>
                ) : null}
              </div>
            ))}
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
            {visibleProjects.map((proj) => (
              <div key={proj.id} className="resume-entry-block">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 style={entryHeadingStyle} className="font-bold text-slate-950">
                    {formatProjectHeading(proj.title, proj.subtitle)}
                    {proj.tags.length > 0 ? (
                      <span className="font-normal text-slate-600">
                        {" "}
                        | {proj.tags.join(", ")}
                      </span>
                    ) : null}
                  </h3>
                </div>
                {proj.bullets.length > 0 ? (
                  <ul
                    style={{ ...bulletListStyle, ...bodyTextStyle }}
                    className="ml-4 mt-0.5 flex flex-col list-disc text-slate-800"
                  >
                    {proj.bullets.map((b, idx) =>
                      b ? <li key={idx}>{b}</li> : null
                    )}
                  </ul>
                ) : null}
              </div>
            ))}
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
            {visibleEducation.map((edu) => (
              <div
                key={edu.id}
                className="resume-entry-block flex items-baseline justify-between gap-2"
              >
                <div className="min-w-0">
                  <h3 style={entryHeadingStyle} className="font-bold text-slate-950">
                    {edu.title}
                  </h3>
                  <p style={bodyTextStyle} className="text-slate-700">
                    {[
                      edu.subtitle,
                      edu.metadata.gpa_or_score || edu.bullets[0],
                    ]
                      .filter(Boolean)
                      .join(" — ")}
                  </p>
                </div>
                <span style={metaStyle} className="shrink-0 text-slate-600">
                  {edu.metadata.year_label ||
                    (edu.start_date
                      ? `${edu.start_date} – ${edu.is_current ? "Present" : edu.end_date || ""}`
                      : "")}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {visibleCertsAndAchievements.length > 0 ? (
        <section>
          <h2
            style={sectionHeadingStyle}
            className="border-b border-slate-300 font-bold uppercase tracking-wider text-slate-900"
          >
            Certifications &amp; Achievements
          </h2>
          <ul
            style={{ ...bulletListStyle, ...bodyTextStyle }}
            className="ml-4 flex flex-col list-disc text-slate-800"
          >
            {visibleCertsAndAchievements.map((item) => (
              <li key={item.id}>
                <strong className="font-semibold text-slate-950">
                  {item.title}
                </strong>
                {item.subtitle ? ` (${item.subtitle})` : ""}
                {item.bullets.length > 0 ? ` — ${item.bullets.join("; ")}` : ""}
              </li>
            ))}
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
              .map((l) => `${l.name} (${l.proficiency})`)
              .join("  •  ")}
          </p>
        </section>
      ) : null}
    </article>
  );
}
