import { safeResumeUrl } from "@/lib/resume/links";
import type { CSSProperties } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import { formatProjectHeading } from "@/components/templates/formatters";
import type { SpacingMode, TailoredResumeContent } from "@/types/resume";

interface PortfolioV1TemplateProps {
  content: TailoredResumeContent;
  spacingMode: SpacingMode;
  interactiveLinks?: boolean;
}

const SPACING_TOKENS: Record<
  SpacingMode,
  {
    containerPad: string;
    headerPad: string;
    nameSize: string;
    colGap: string;
    sectionGap: string;
    headingMargin: string;
    bodyText: string;
    itemSpace: string;
    bulletSpace: string;
    chipWrapGap: string;
    linkGap: string;
    chipText: string;
  }
> = {
  auto: {
    containerPad: "",
    headerPad:
      "gap-3 pb-[var(--rb-header-pad,10px)] mb-[var(--rb-section-gap,14px)]",
    nameSize:
      "[font-size:calc(2.15rem*var(--rb-font-scale,1))] mb-[calc(6px*var(--rb-font-scale,1))]",
    colGap: "gap-6",
    sectionGap: "gap-[var(--rb-section-gap,14px)]",
    headingMargin: "pb-1 mb-[var(--rb-heading-gap,8px)]",
    bodyText:
      "[font-size:calc(9.4pt*var(--rb-font-scale,1))] [line-height:var(--rb-line-height,1.44)]",
    itemSpace: "mb-[var(--rb-item-gap,10px)] last:mb-0",
    bulletSpace: "space-y-[var(--rb-bullet-gap,2px)]",
    chipWrapGap: "gap-x-1.5 gap-y-[var(--rb-bullet-gap,6px)]",
    linkGap: "gap-[var(--rb-bullet-gap,4px)]",
    chipText:
      "[font-size:calc(9pt*var(--rb-font-scale,1))] px-2 py-0.5",
  },
  compact: {
    containerPad: "px-[28px] py-[18px] print:pt-[14px] print:px-[22px] print:pb-[8px]",
    headerPad: "pb-2 mb-3 gap-2",
    nameSize: "text-3xl mb-1.5",
    colGap: "gap-4",
    sectionGap: "gap-2.5",
    headingMargin: "pb-0.5 mb-1.5",
    bodyText: "text-[8.75pt] leading-snug",
    itemSpace: "mb-2",
    bulletSpace: "space-y-0.5",
    chipWrapGap: "gap-1.5",
    linkGap: "gap-1",
    chipText: "text-[8.5pt] px-1.5 py-0.5",
  },
  standard: {
    containerPad: "p-[28px_36px] print:pt-[20px] print:px-[26px] print:pb-0",
    headerPad: "pb-3 mb-4 gap-3",
    nameSize: "text-4xl mb-2",
    colGap: "gap-6",
    sectionGap: "gap-4",
    headingMargin: "pb-1 mb-2.5",
    bodyText: "text-[9.5pt] leading-relaxed",
    itemSpace: "mb-3",
    bulletSpace: "space-y-0.5",
    chipWrapGap: "gap-1.5",
    linkGap: "gap-1",
    chipText: "text-[9.5pt] px-2 py-0.5",
  },
  relaxed: {
    containerPad: "px-[40px] py-[32px] print:pt-[24px] print:px-[30px] print:pb-0",
    headerPad: "pb-4 mb-5 gap-4",
    nameSize: "text-4xl mb-2.5",
    colGap: "gap-7",
    sectionGap: "gap-5",
    headingMargin: "pb-1 mb-3",
    bodyText: "text-[10pt] leading-relaxed",
    itemSpace: "mb-4",
    bulletSpace: "space-y-0.5",
    chipWrapGap: "gap-1.5",
    linkGap: "gap-1",
    chipText: "text-[9.5pt] px-2.5 py-0.5",
  },
};

function stripProtocol(url: string): string {
  return url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");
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
}: PortfolioV1TemplateProps) {
  const t = SPACING_TOKENS[spacingMode];
  const { contact } = content;
  const qrUrl = safeResumeUrl(content.qr_target_url || contact.portfolio_url || contact.linkedin_url);

  const autoSectionHeadingStyle: CSSProperties | undefined =
    spacingMode === "auto"
      ? { fontSize: "calc(9.5pt * var(--rb-font-scale, 1))" }
      : undefined;
  const autoExpHeadingStyle: CSSProperties | undefined =
    spacingMode === "auto"
      ? { fontSize: "calc(10.5pt * var(--rb-font-scale, 1))" }
      : undefined;
  const autoSubheadingStyle: CSSProperties | undefined =
    spacingMode === "auto"
      ? { fontSize: "calc(10pt * var(--rb-font-scale, 1))" }
      : undefined;
  const autoMetaStyle: CSSProperties | undefined =
    spacingMode === "auto"
      ? {
          fontSize: "calc(9.1pt * var(--rb-font-scale, 1))",
          lineHeight: "var(--rb-line-height, 1.44)",
        }
      : undefined;

  return (
    <article
      data-spacing={spacingMode}
      className={`resume-container w-[794px] min-h-[1123px] shrink-0 bg-white font-display text-left text-gray-800 shadow-2xl dark:shadow-[0_14px_40px_-10px_rgba(0,0,0,0.75)] print:w-[210mm] print:min-h-[297mm] print:shadow-none ${t.containerPad}`}
    >
      {/* Header */}
      <header
        className={`flex flex-row items-start justify-between border-b-2 border-slate-800 ${t.headerPad}`}
      >
        <div className="min-w-0 flex-1">
          <h1
            className={`font-bold uppercase tracking-wider text-slate-800 ${t.nameSize}`}
          >
            {contact.full_name || "Your Name"}
          </h1>
          <div
            style={autoMetaStyle}
            className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium text-slate-600"
          >
            {contact.location ? (
              <div className="flex items-center gap-1.5">
                <MapPin className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span>{contact.location}</span>
              </div>
            ) : null}
            {contact.phone ? (
              <div className="flex items-center gap-1.5">
                <Phone className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span>{contact.phone}</span>
              </div>
            ) : null}
            {contact.email ? (
              <div className="flex items-center gap-1.5">
                <Mail className="h-3.5 w-3.5 shrink-0 text-primary" />
                <span>{contact.email}</span>
              </div>
            ) : null}
          </div>
        </div>

        {qrUrl ? (
          <div className="ml-4 h-[76px] w-[76px] shrink-0 border border-primary/20 bg-white p-1 print:h-[60px] print:w-[60px]">
            <QRCodeSVG
              value={qrUrl}
              size={68}
              level="M"
              fgColor="#1e293b"
              bgColor="#ffffff"
              title="Portfolio QR"
              className="h-full w-full"
            />
          </div>
        ) : null}
      </header>

      {/* Two-Column Body (63% Left / 37% Right Locked) */}
      <div className={`grid grid-cols-[minmax(0,63fr)_minmax(0,37fr)] ${t.colGap}`}>
        {/* Left Column (63%) */}
        <div className={`flex min-w-0 flex-col ${t.sectionGap}`}>
          {content.summary ? (
            <section>
              <h2
                style={autoSectionHeadingStyle}
                className={`border-b border-gray-200 text-xs font-bold uppercase tracking-widest text-slate-800 ${t.headingMargin}`}
              >
                Professional Summary
              </h2>
              <p className={`text-left text-gray-700 ${t.bodyText}`}>
                {content.summary}
              </p>
            </section>
          ) : null}

          {content.experience.length > 0 ? (
            <section>
              <h2
                style={autoSectionHeadingStyle}
                className={`border-b border-gray-200 text-sm font-bold uppercase tracking-widest text-slate-800 ${t.headingMargin}`}
              >
                Professional Experience
              </h2>
              {content.experience.map((job) => {
                const dateLabel = formatDateRange(
                  job.start_date,
                  job.end_date,
                  job.is_current
                );
                return (
                  <div key={job.id} className={t.itemSpace}>
                    <h3
                      style={autoExpHeadingStyle}
                      className="text-[10.5pt] font-bold text-black"
                    >
                      {job.title}
                    </h3>
                    <div
                      style={autoMetaStyle}
                      className="mb-1 flex justify-between text-[9.5pt] font-medium text-slate-500"
                    >
                      <span>
                        {[job.subtitle, job.location].filter(Boolean).join(" • ")}
                      </span>
                      {dateLabel ? <span>{dateLabel}</span> : null}
                    </div>
                    {job.bullets.length > 0 ? (
                      <ul
                        className={`ml-4 list-disc text-gray-700 ${t.bulletSpace} ${t.bodyText}`}
                      >
                        {job.bullets.map((point, idx) => (
                          <li key={idx}>{point}</li>
                        ))}
                      </ul>
                    ) : null}
                  </div>
                );
              })}
            </section>
          ) : null}

          {content.projects.length > 0 ? (
            <section>
              <h2
                style={autoSectionHeadingStyle}
                className={`border-b border-gray-200 text-xs font-bold uppercase tracking-widest text-slate-800 ${t.headingMargin}`}
              >
                Projects
              </h2>
              {content.projects.map((proj) => (
                <div key={proj.id} className={t.itemSpace}>
                  <h3
                    style={autoSubheadingStyle}
                    className="text-[10pt] font-bold text-black"
                  >
                    {formatProjectHeading(proj.title, proj.subtitle)}
                    {proj.metadata.live_url ? (
                      interactiveLinks ? (
                        <a
                          href={safeResumeUrl(proj.metadata.live_url)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-1.5 text-xs text-primary no-underline"
                        >
                          ↗
                        </a>
                      ) : (
                        <span className="ml-1.5 text-xs text-primary">↗</span>
                      )
                    ) : null}
                  </h3>
                  {proj.tags.length > 0 ? (
                    <p
                      style={autoMetaStyle}
                      className="mb-1 text-[8.75pt] font-medium text-slate-600"
                    >
                      {proj.tags.join(", ")}
                    </p>
                  ) : null}
                  {proj.bullets.length > 0 ? (
                    <ul
                      className={`ml-4 list-disc text-gray-700 ${t.bulletSpace} ${t.bodyText}`}
                    >
                      {proj.bullets.map((bullet, idx) => (
                        <li key={idx}>{bullet}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </section>
          ) : null}

          {content.education.length > 0 ? (
            <section>
              <h2
                style={autoSectionHeadingStyle}
                className={`border-b border-gray-200 text-sm font-bold uppercase tracking-widest text-slate-800 ${t.headingMargin}`}
              >
                Education
              </h2>
              {content.education.map((edu) => {
                const yearText =
                  edu.metadata.year_label ||
                  formatDateRange(edu.start_date, edu.end_date, edu.is_current);
                const detailLine = edu.metadata.gpa_or_score || edu.bullets[0];
                return (
                  <div key={edu.id} className={t.itemSpace}>
                    <h3
                      style={autoSubheadingStyle}
                      className="text-[10pt] font-bold text-black"
                    >
                      {edu.title}
                    </h3>
                    {edu.subtitle ? (
                      <div
                        style={autoMetaStyle}
                        className="text-[9.5pt] font-semibold text-slate-800"
                      >
                        {edu.subtitle}
                      </div>
                    ) : null}
                    {detailLine ? (
                      <div
                        style={autoMetaStyle}
                        className="text-[9pt] text-slate-600"
                      >
                        {detailLine}
                      </div>
                    ) : null}
                    {yearText ? (
                      <div
                        style={autoMetaStyle}
                        className="text-[8.75pt] italic text-slate-500"
                      >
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
        <div className={`flex min-w-0 flex-col ${t.sectionGap}`}>
          {content.skills.length > 0 ? (
            <section>
              <h2
                style={autoSectionHeadingStyle}
                className={`border-b border-gray-200 text-sm font-bold uppercase tracking-widest text-slate-800 ${t.headingMargin}`}
              >
                Technical Skills
              </h2>
              {content.skills.map((cat) => (
                <div key={cat.id} className={t.itemSpace}>
                  <span
                    style={autoMetaStyle}
                    className="mb-1 block text-[9.5pt] font-bold text-primary"
                  >
                    {cat.title}
                  </span>
                  <div className={`flex flex-wrap ${t.chipWrapGap}`}>
                    {cat.tags.map((skill) => (
                      <span
                        key={skill}
                        className={`h-fit rounded border border-slate-200 bg-slate-100 font-medium leading-none text-slate-700 ${t.chipText}`}
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </section>
          ) : null}

          {content.certifications.length > 0 ? (
            <section>
              <h2
                style={autoSectionHeadingStyle}
                className={`border-b border-gray-200 text-sm font-bold uppercase tracking-widest text-slate-800 ${t.headingMargin}`}
              >
                Certifications
              </h2>
              {content.certifications.map((cert) => (
                <div key={cert.id} className={t.itemSpace}>
                  <h3
                    style={autoSubheadingStyle}
                    className="text-[10pt] font-bold text-black"
                  >
                    {cert.title}
                  </h3>
                  {cert.subtitle ? (
                    <div
                      style={autoMetaStyle}
                      className="text-[9.5pt] font-semibold text-slate-800"
                    >
                      {cert.subtitle}
                    </div>
                  ) : null}
                  {cert.bullets.length > 0 ? (
                    <ul
                      className={`ml-4 mt-1 list-disc text-gray-700 ${t.bulletSpace} ${t.bodyText}`}
                    >
                      {cert.bullets.map((b, idx) => (
                        <li key={idx}>{b}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </section>
          ) : null}

          {content.achievements.length > 0 ? (
            <section>
              <h2
                style={autoSectionHeadingStyle}
                className={`border-b border-gray-200 text-sm font-bold uppercase tracking-widest text-slate-800 ${t.headingMargin}`}
              >
                Achievements
              </h2>
              {content.achievements.map((ach) => (
                <div key={ach.id} className={t.itemSpace}>
                  <h3
                    style={autoSubheadingStyle}
                    className="text-[9.5pt] font-bold text-black"
                  >
                    {ach.title}
                  </h3>
                  {ach.subtitle ? (
                    <div
                      style={autoMetaStyle}
                      className="text-[8.75pt] text-slate-600"
                    >
                      {ach.subtitle}
                    </div>
                  ) : null}
                  {ach.bullets.length > 0 ? (
                    <ul
                      className={`ml-4 mt-0.5 list-disc text-gray-700 ${t.bulletSpace} ${t.bodyText}`}
                    >
                      {ach.bullets.map((b, idx) => (
                        <li key={idx}>{b}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </section>
          ) : null}

          {content.languages.length > 0 ? (
            <section>
              <h2
                style={autoSectionHeadingStyle}
                className={`border-b border-gray-200 text-sm font-bold uppercase tracking-widest text-slate-800 ${t.headingMargin}`}
              >
                Languages
              </h2>
              <div className={`flex flex-wrap ${t.chipWrapGap}`}>
                {content.languages.map((lang, idx) => (
                  <span
                    key={`${lang.name}-${idx}`}
                    className={`rounded border border-slate-200 bg-slate-100 font-medium text-slate-700 ${t.chipText}`}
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
                style={autoSectionHeadingStyle}
                className={`border-b border-gray-200 text-sm font-bold uppercase tracking-widest text-slate-800 ${t.headingMargin}`}
              >
                Links
              </h2>
              <div
                style={autoMetaStyle}
                className={`flex flex-col text-[9.25pt] ${t.linkGap}`}
              >
                {contact.portfolio_url ? (
                  interactiveLinks ? (
                    <a
                      href={safeResumeUrl(contact.portfolio_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-fit border-b border-dotted border-primary font-semibold text-primary hover:opacity-80"
                    >
                      {stripProtocol(contact.portfolio_url)}
                    </a>
                  ) : (
                    <span className="w-fit border-b border-dotted border-primary font-semibold text-primary">
                      {stripProtocol(contact.portfolio_url)}
                    </span>
                  )
                ) : null}
                {contact.github_url ? (
                  interactiveLinks ? (
                    <a
                      href={safeResumeUrl(contact.github_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-fit border-b border-dotted border-primary font-semibold text-primary hover:opacity-80"
                    >
                      {stripProtocol(contact.github_url)}
                    </a>
                  ) : (
                    <span className="w-fit border-b border-dotted border-primary font-semibold text-primary">
                      {stripProtocol(contact.github_url)}
                    </span>
                  )
                ) : null}
                {contact.linkedin_url ? (
                  interactiveLinks ? (
                    <a
                      href={safeResumeUrl(contact.linkedin_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-fit border-b border-dotted border-primary font-semibold text-primary hover:opacity-80"
                    >
                      {stripProtocol(contact.linkedin_url)}
                    </a>
                  ) : (
                    <span className="w-fit border-b border-dotted border-primary font-semibold text-primary">
                      {stripProtocol(contact.linkedin_url)}
                    </span>
                  )
                ) : null}
              </div>
            </section>
          ) : null}
        </div>
      </div>
    </article>
  );
}
