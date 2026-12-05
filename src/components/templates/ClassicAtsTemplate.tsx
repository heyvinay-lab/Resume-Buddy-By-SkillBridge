import type { CSSProperties } from "react";
import { formatProjectHeading } from "@/components/templates/formatters";
import { formatLinkLabel, safeResumeUrl } from "@/lib/resume/links";
import type { SpacingMode, TailoredResumeContent } from "@/types/resume";

interface ClassicAtsTemplateProps {
  content: TailoredResumeContent;
  spacingMode: SpacingMode;
  interactiveLinks?: boolean;
}

const CLASSIC_SPACING: Record<
  SpacingMode,
  {
    pad: string;
    headerPad: string;
    gap: string;
    body: string;
    name: string;
    headingGap: string;
    itemSpace: string;
    bulletSpace: string;
  }
> = {
  auto: {
    pad: "",
    headerPad: "pb-[var(--rb-header-pad,10px)]",
    gap: "flex flex-col gap-[var(--rb-section-gap,14px)]",
    body: "[font-size:calc(9.6pt*var(--rb-font-scale,1))] [line-height:var(--rb-line-height,1.44)]",
    name: "[font-size:calc(1.875rem*var(--rb-font-scale,1))]",
    headingGap: "mb-[var(--rb-heading-gap,6px)]",
    itemSpace: "flex flex-col gap-[var(--rb-item-gap,8px)]",
    bulletSpace: "flex flex-col gap-[var(--rb-bullet-gap,2px)]",
  },
  compact: {
    pad: "px-[28px] py-[20px] print:px-[22px] print:py-[16px]",
    headerPad: "pb-2.5",
    gap: "space-y-2.5",
    body: "text-[9pt] leading-snug",
    name: "text-2xl",
    headingGap: "mb-1",
    itemSpace: "space-y-2",
    bulletSpace: "space-y-0.5",
  },
  standard: {
    pad: "px-[36px] py-[28px] print:px-[26px] print:py-[22px]",
    headerPad: "pb-2.5",
    gap: "space-y-4",
    body: "text-[9.75pt] leading-relaxed",
    name: "text-3xl",
    headingGap: "mb-1.5",
    itemSpace: "space-y-2.5",
    bulletSpace: "space-y-0.5",
  },
  relaxed: {
    pad: "px-[42px] py-[34px] print:px-[30px] print:py-[26px]",
    headerPad: "pb-2.5",
    gap: "space-y-5",
    body: "text-[10.25pt] leading-relaxed",
    name: "text-3xl",
    headingGap: "mb-1.5",
    itemSpace: "space-y-3",
    bulletSpace: "space-y-0.5",
  },
};

export function ClassicAtsTemplate({
  content,
  spacingMode,
}: ClassicAtsTemplateProps) {
  const t = CLASSIC_SPACING[spacingMode];
  const { contact } = content;

  const autoSubheadingStyle: CSSProperties | undefined =
    spacingMode === "auto"
      ? { fontSize: "calc(10pt * var(--rb-font-scale, 1))" }
      : undefined;
  const autoMetaStyle: CSSProperties | undefined =
    spacingMode === "auto"
      ? {
          fontSize: "calc(9pt * var(--rb-font-scale, 1))",
          lineHeight: "var(--rb-line-height, 1.44)",
        }
      : undefined;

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

  return (
    <article
      data-spacing={spacingMode}
      className={`resume-container w-[794px] min-h-[1123px] shrink-0 bg-white font-sans text-left text-slate-900 shadow-2xl dark:shadow-[0_14px_40px_-10px_rgba(0,0,0,0.75)] print:w-[210mm] print:min-h-[297mm] print:shadow-none ${t.pad} ${t.gap}`}
    >
      <header className={`border-b-2 border-slate-900 text-center ${t.headerPad}`}>
        <h1 className={`font-bold tracking-tight text-slate-950 ${t.name}`}>
          {contact.full_name || "Your Name"}
        </h1>
        {contactLine ? (
          <p
            style={autoMetaStyle}
            className="mt-1 text-[9pt] font-medium text-slate-700"
          >
            {contactLine}
          </p>
        ) : null}
      </header>

      {content.summary ? (
        <section>
          <h2
            style={autoSubheadingStyle}
            className={`border-b border-slate-300 pb-0.5 text-[10pt] font-bold uppercase tracking-wider text-slate-900 ${t.headingGap}`}
          >
            Summary
          </h2>
          <p className={`text-slate-800 ${t.body}`}>{content.summary}</p>
        </section>
      ) : null}

      {content.skills.length > 0 ? (
        <section>
          <h2
            style={autoSubheadingStyle}
            className={`border-b border-slate-300 pb-0.5 text-[10pt] font-bold uppercase tracking-wider text-slate-900 ${t.headingGap}`}
          >
            Technical Skills
          </h2>
          <div className={`space-y-0.5 text-slate-800 ${t.bulletSpace} ${t.body}`}>
            {content.skills.map((cat) => (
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

      {content.experience.length > 0 ? (
        <section>
          <h2
            style={autoSubheadingStyle}
            className={`border-b border-slate-300 pb-0.5 text-[10pt] font-bold uppercase tracking-wider text-slate-900 ${t.headingGap}`}
          >
            Experience
          </h2>
          <div className={t.itemSpace}>
            {content.experience.map((job) => (
              <div key={job.id}>
                <div className="flex items-baseline justify-between">
                  <h3
                    style={autoSubheadingStyle}
                    className="text-[10pt] font-bold text-slate-950"
                  >
                    {job.title}
                    {job.subtitle ? ` — ${job.subtitle}` : ""}
                  </h3>
                  <span style={autoMetaStyle} className="text-[9pt] text-slate-600">
                    {job.start_date
                      ? `${job.start_date} – ${job.is_current ? "Present" : job.end_date || ""}`
                      : ""}
                  </span>
                </div>
                {job.bullets.length > 0 ? (
                  <ul className={`ml-4 mt-0.5 list-disc text-slate-800 ${t.bulletSpace} ${t.body}`}>
                    {job.bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {content.projects.length > 0 ? (
        <section>
          <h2
            style={autoSubheadingStyle}
            className={`border-b border-slate-300 pb-0.5 text-[10pt] font-bold uppercase tracking-wider text-slate-900 ${t.headingGap}`}
          >
            Projects
          </h2>
          <div className={t.itemSpace}>
            {content.projects.map((proj) => (
              <div key={proj.id}>
                <div className="flex items-baseline justify-between">
                  <h3
                    style={autoSubheadingStyle}
                    className="text-[10pt] font-bold text-slate-950"
                  >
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
                  <ul className={`ml-4 mt-0.5 list-disc text-slate-800 ${t.bulletSpace} ${t.body}`}>
                    {proj.bullets.map((b, idx) => (
                      <li key={idx}>{b}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {content.education.length > 0 ? (
        <section>
          <h2
            style={autoSubheadingStyle}
            className={`border-b border-slate-300 pb-0.5 text-[10pt] font-bold uppercase tracking-wider text-slate-900 ${t.headingGap}`}
          >
            Education
          </h2>
          <div className={t.itemSpace}>
            {content.education.map((edu) => (
              <div key={edu.id} className="flex items-baseline justify-between">
                <div>
                  <h3
                    style={autoSubheadingStyle}
                    className="text-[10pt] font-bold text-slate-950"
                  >
                    {edu.title}
                  </h3>
                  <p className={`text-slate-700 ${t.body}`}>
                    {[
                      edu.subtitle,
                      edu.metadata.gpa_or_score || edu.bullets[0],
                    ]
                      .filter(Boolean)
                      .join(" — ")}
                  </p>
                </div>
                <span style={autoMetaStyle} className="text-[9pt] text-slate-600">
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

      {content.certifications.length > 0 || content.achievements.length > 0 ? (
        <section>
          <h2
            style={autoSubheadingStyle}
            className={`border-b border-slate-300 pb-0.5 text-[10pt] font-bold uppercase tracking-wider text-slate-900 ${t.headingGap}`}
          >
            Certifications &amp; Achievements
          </h2>
          <ul className={`ml-4 list-disc text-slate-800 ${t.bulletSpace} ${t.body}`}>
            {[...content.certifications, ...content.achievements].map((item) => (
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

      {content.languages.length > 0 ? (
        <section>
          <h2
            style={autoSubheadingStyle}
            className={`border-b border-slate-300 pb-0.5 text-[10pt] font-bold uppercase tracking-wider text-slate-900 ${t.headingGap}`}
          >
            Languages
          </h2>
          <p className={`text-slate-800 ${t.body}`}>
            {content.languages
              .map((l) => `${l.name} (${l.proficiency})`)
              .join("  •  ")}
          </p>
        </section>
      ) : null}
    </article>
  );
}
