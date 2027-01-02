import type { CSSProperties } from "react";
import { Mail, MapPin, Phone } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  collectSafeResumeLinks,
  formatProjectHeading,
  formatResumeDateRange,
} from "@/components/templates/formatters";
import { resolvePaperSize } from "@/lib/resume/auto-fit";
import {
  DEFAULT_RESUME_LAYOUT,
  resumeSectionIds,
  resumeSectionName,
} from "@/lib/resume/document";
import { normalizeImportedUrl } from "@/lib/resume/links";
import {
  getHiddenSectionSet,
  getVisibleSectionEntries,
} from "@/lib/resume/sections";
import type {
  ResumeEntrySlice,
  ResumePagePlan,
  ResumeSectionSlice,
} from "@/lib/resume/pagination";
import type {
  MasterBankItem,
  SpacingMode,
  TailoredResumeContent,
} from "@/types/resume";

interface PortfolioClassicTemplateProps {
  content: TailoredResumeContent;
  spacingMode: SpacingMode;
  interactiveLinks?: boolean;
  multipage?: boolean;
  headingTag?: "h1" | "h2";
  pageSlice?: ResumePagePlan;
  pageVars?: CSSProperties;
  className?: string;
  ariaLabel?: string;
}

const RIGHT_COLUMN_SECTIONS = new Set([
  "skills",
  "certifications",
  "achievements",
  "languages",
  "links",
]);

function SectionHeading({
  title,
  style,
  continuation,
}: {
  title: string;
  style: CSSProperties;
  continuation?: boolean;
}) {
  return (
    <h2
      style={style}
      className="border-b border-gray-200 pb-1 font-bold uppercase tracking-widest text-slate-800"
    >
      {title}
      {continuation ? (
        <span className="ml-1.5 text-[0.82em] font-medium normal-case tracking-normal text-slate-400">
          (cont.)
        </span>
      ) : null}
    </h2>
  );
}

function ExternalArrow({
  href,
  label,
  interactiveLinks,
}: {
  href: string | null;
  label: string;
  interactiveLinks: boolean;
}) {
  if (!href) return null;
  if (interactiveLinks) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${label}`}
        className="ml-2 text-[0.85em] font-semibold text-[var(--resume-accent)] no-underline hover:opacity-80"
      >
        ↗
      </a>
    );
  }
  return (
    <span className="ml-2 text-[0.85em] font-semibold text-[var(--resume-accent)]">
      ↗
    </span>
  );
}

export function PortfolioClassicTemplate({
  content,
  spacingMode,
  interactiveLinks = true,
  multipage = false,
  headingTag = "h1",
  pageSlice,
  pageVars,
  className,
  ariaLabel,
}: PortfolioClassicTemplateProps) {
  const layout = content.layout ?? DEFAULT_RESUME_LAYOUT;
  const hidden = getHiddenSectionSet(layout);
  const paperSize = resolvePaperSize(layout);
  const { contact } = content;
  const qrUrl = normalizeImportedUrl(
    content.qr_target_url || contact.portfolio_url || contact.linkedin_url
  );
  const accentColor =
    content.layout?.accent_color || DEFAULT_RESUME_LAYOUT.accent_color;

  const isManual = spacingMode === "standard" || spacingMode === "relaxed";
  const fallbackPad = `${Math.round(layout.margin_mm * (96 / 25.4))}px`;
  const fallbackBaseFont = isManual ? `${layout.font_size}pt` : "10pt";

  const containerStyle = {
    "--resume-accent": accentColor,
    "--rb-base-font": fallbackBaseFont,
    ...pageVars,
  } as CSSProperties;

  const typefaceStyle: CSSProperties =
    layout.font === "serif"
      ? { fontFamily: 'var(--font-serif), Georgia, "Times New Roman", serif' }
      : layout.font === "mono"
        ? {
            fontFamily:
              "var(--font-mono), ui-monospace, SFMono-Regular, Menlo, monospace",
          }
        : {
            fontFamily:
              'var(--font-space-grotesk), "Space Grotesk", system-ui, sans-serif',
          };

  const measureStyle: CSSProperties = {
    ...typefaceStyle,
    padding: `var(--rb-page-pad-y, ${isManual ? fallbackPad : "28px"}) var(--rb-page-pad-x, ${isManual ? fallbackPad : "36px"})`,
    fontSize: "calc(var(--rb-base-font, 10pt) * var(--rb-font-scale, 1))",
    lineHeight: "var(--rb-line-height, 1.5)",
  };

  const headerStyle: CSSProperties = {
    paddingBottom: "calc(var(--rb-header-gap, 16px) * 0.75)",
    marginBottom: "var(--rb-header-gap, 16px)",
  };

  const nameStyle: CSSProperties = {
    fontSize: "calc(2.25em * var(--rb-heading-scale, 1.04))",
    lineHeight: 1.11,
    marginBottom: "0.22em",
  };

  const sectionHeadingStyle: CSSProperties = {
    fontSize: "calc(0.875em * var(--rb-heading-scale, 1))",
    marginBottom: "var(--rb-heading-gap, 10px)",
  };

  const entryBlockStyle: CSSProperties = {
    marginBottom: "var(--rb-item-gap, 10px)",
  };

  const bulletListStyle: CSSProperties = {
    gap: "calc(var(--rb-bullet-gap, 4px) * 0.65)",
    marginTop: "calc(var(--rb-bullet-gap, 4px) * 0.55)",
  };

  const skillRowStyle: CSSProperties = {
    gap: "var(--rb-skill-gap, 6px)",
  };

  const visibleExperience = getVisibleSectionEntries(content, "experience");
  const visibleProjects = getVisibleSectionEntries(content, "projects");
  const visibleEducation = getVisibleSectionEntries(content, "education");
  const visibleSkills = getVisibleSectionEntries(content, "skills");
  const visibleCertifications = getVisibleSectionEntries(content, "certifications");
  const visibleAchievements = getVisibleSectionEntries(content, "achievements");
  const visibleVolunteer = getVisibleSectionEntries(content, "volunteer");
  const visiblePublications = getVisibleSectionEntries(content, "publications");
  const visibleLanguages = content.languages.filter((lang) => lang.name);
  const visibleLinks = collectSafeResumeLinks(contact);

  const orderedIds = resumeSectionIds(content, "classic");
  const allOrderedIds = hidden.has("links")
    ? orderedIds
    : [...orderedIds, "links"];

  const hasRenderableSection = (id: string): boolean => {
    if (hidden.has(id)) return false;
    if (id === "summary") return Boolean(content.summary.trim());
    if (id === "experience") return visibleExperience.length > 0;
    if (id === "projects") return visibleProjects.length > 0;
    if (id === "education") return visibleEducation.length > 0;
    if (id === "volunteer") return visibleVolunteer.length > 0;
    if (id === "publications") return visiblePublications.length > 0;
    if (id === "skills") return visibleSkills.length > 0;
    if (id === "certifications") return visibleCertifications.length > 0;
    if (id === "achievements") return visibleAchievements.length > 0;
    if (id === "languages") return visibleLanguages.length > 0;
    if (id === "links") return visibleLinks.length > 0;
    const custom = content.custom_sections?.find((s) => s.id === id);
    return Boolean(custom && custom.entries.length > 0);
  };

  const leftSectionIds = allOrderedIds.filter(
    (id) => !RIGHT_COLUMN_SECTIONS.has(id) && hasRenderableSection(id)
  );
  const rightSectionIds = allOrderedIds.filter(
    (id) => RIGHT_COLUMN_SECTIONS.has(id) && hasRenderableSection(id)
  );

  const hasLeftColumn = leftSectionIds.length > 0;
  const hasRightColumn = rightSectionIds.length > 0;

  const NameTag = headingTag === "h2" ? "h2" : "h1";

  const renderExperienceEntry = (
    item: MasterBankItem,
    entrySlice?: ResumeEntrySlice
  ) => {
    const dateLabel = formatResumeDateRange(item);
    const metaLeft = [item.subtitle, item.location].filter(Boolean).join(" · ");
    const liveHref = normalizeImportedUrl(item.metadata.live_url);
    const bStart = entrySlice?.bulletStart ?? 0;
    const bEnd = entrySlice?.bulletEnd ?? item.bullets.length;
    const visibleBulletEntries = item.bullets
      .map((point, idx) => ({ point, idx }))
      .slice(bStart, bEnd)
      .filter((b) => Boolean(b.point));

    return (
      <div
        key={item.id}
        data-rb-entry={item.id}
        style={entryBlockStyle}
        className="resume-entry-block last:!mb-0"
      >
        <h3 className="text-[1.02em] leading-[var(--rb-line-height,1.45)] font-bold text-black">
          {item.title}
          {entrySlice?.continuation ? (
            <span className="ml-1.5 text-[0.88em] font-medium text-slate-400">
              (cont.)
            </span>
          ) : null}
          <ExternalArrow
            href={liveHref}
            label={item.title}
            interactiveLinks={interactiveLinks}
          />
        </h3>
        {!entrySlice?.continuation && (metaLeft || dateLabel) ? (
          <div className="mb-1 flex flex-wrap items-baseline justify-between gap-x-2 text-[0.95em] font-medium text-slate-500">
            <span>{metaLeft}</span>
            {dateLabel ? (
              <span className="shrink-0 tabular-nums">{dateLabel}</span>
            ) : null}
          </div>
        ) : null}
        {visibleBulletEntries.length > 0 ? (
          <ul
            style={bulletListStyle}
            className="ml-4 block list-disc text-[0.95em] leading-[var(--rb-line-height,1.45)] text-gray-700"
          >
            {visibleBulletEntries.map(({ point, idx }) => (
              <li key={idx} data-rb-bullet={idx}>
                {point}
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    );
  };

  const renderSection = (id: string, sectionSlice?: ResumeSectionSlice) => {
    const sliceMap = new Map<string, ResumeEntrySlice>();
    if (sectionSlice) {
      for (const es of sectionSlice.entrySlices) {
        sliceMap.set(es.entryId, es);
      }
    }
    const filterEntries = <T extends { id: string }>(
      items: T[]
    ): Array<{ item: T; slice?: ResumeEntrySlice }> => {
      if (!sectionSlice) {
        return items.map((item) => ({ item }));
      }
      return items
        .filter((item) => sliceMap.has(item.id))
        .map((item) => ({ item, slice: sliceMap.get(item.id) }));
    };

    if (id === "summary") {
      return (
        <section
          key="summary"
          data-rb-section="summary"
          className="resume-section-block"
        >
          <SectionHeading
            title="Professional Summary"
            style={sectionHeadingStyle}
            continuation={sectionSlice?.continuation}
          />
          <p
            data-rb-entry="summary-body"
            className="whitespace-pre-wrap text-left text-[0.95em] leading-[var(--rb-line-height,1.45)] text-gray-700"
          >
            {content.summary}
          </p>
        </section>
      );
    }

    if (id === "experience") {
      const items = filterEntries(visibleExperience);
      if (items.length === 0) return null;
      return (
        <section
          key="experience"
          data-rb-section="experience"
          className="resume-section-block"
        >
          <SectionHeading
            title="Professional Experience"
            style={sectionHeadingStyle}
            continuation={sectionSlice?.continuation}
          />
          {items.map(({ item, slice }) => renderExperienceEntry(item, slice))}
        </section>
      );
    }

    if (id === "volunteer") {
      const items = filterEntries(visibleVolunteer);
      if (items.length === 0) return null;
      return (
        <section
          key="volunteer"
          data-rb-section="volunteer"
          className="resume-section-block"
        >
          <SectionHeading
            title="Volunteer Experience"
            style={sectionHeadingStyle}
            continuation={sectionSlice?.continuation}
          />
          {items.map(({ item, slice }) => renderExperienceEntry(item, slice))}
        </section>
      );
    }

    if (id === "publications") {
      const items = filterEntries(visiblePublications);
      if (items.length === 0) return null;
      return (
        <section
          key="publications"
          data-rb-section="publications"
          className="resume-section-block"
        >
          <SectionHeading
            title="Publications"
            style={sectionHeadingStyle}
            continuation={sectionSlice?.continuation}
          />
          {items.map(({ item, slice }) => renderExperienceEntry(item, slice))}
        </section>
      );
    }

    if (id === "projects") {
      const items = filterEntries(visibleProjects);
      if (items.length === 0) return null;
      return (
        <section
          key="projects"
          data-rb-section="projects"
          className="resume-section-block"
        >
          <SectionHeading
            title="Projects"
            style={sectionHeadingStyle}
            continuation={sectionSlice?.continuation}
          />
          {items.map(({ item: proj, slice: entrySlice }) => {
            const liveHref = normalizeImportedUrl(
              proj.metadata.live_url || proj.metadata.github_url
            );
            const secondaryGithub = normalizeImportedUrl(
              proj.metadata.secondary_github_url
            );
            const dateLabel = formatResumeDateRange(proj);
            const bStart = entrySlice?.bulletStart ?? 0;
            const bEnd = entrySlice?.bulletEnd ?? proj.bullets.length;
            const visibleBulletEntries = proj.bullets
              .map((bullet, idx) => ({ bullet, idx }))
              .slice(bStart, bEnd)
              .filter((b) => Boolean(b.bullet));
            return (
              <div
                key={proj.id}
                data-rb-entry={proj.id}
                style={entryBlockStyle}
                className="resume-entry-block last:!mb-0"
              >
                <div className="flex items-baseline justify-between gap-x-2">
                  <h3 className="min-w-0 flex-1 text-[1em] leading-[var(--rb-line-height,1.45)] font-bold text-black">
                    {formatProjectHeading(proj.title, proj.subtitle)}
                    {entrySlice?.continuation ? (
                      <span className="ml-1.5 text-[0.88em] font-medium text-slate-400">
                        (cont.)
                      </span>
                    ) : null}
                    <ExternalArrow
                      href={liveHref}
                      label={proj.title}
                      interactiveLinks={interactiveLinks}
                    />
                    {secondaryGithub ? (
                      <ExternalArrow
                        href={secondaryGithub}
                        label={`${proj.title} source`}
                        interactiveLinks={interactiveLinks}
                      />
                    ) : null}
                  </h3>
                  {!entrySlice?.continuation && dateLabel ? (
                    <span className="shrink-0 text-[0.9em] font-medium italic tabular-nums text-slate-500">
                      {dateLabel}
                    </span>
                  ) : null}
                </div>
                {!entrySlice?.continuation && proj.tags.length > 0 ? (
                  <p className="mb-1 text-[0.9em] font-medium leading-[var(--rb-line-height,1.45)] text-slate-600">
                    {proj.tags.join(", ")}
                  </p>
                ) : null}
                {visibleBulletEntries.length > 0 ? (
                  <ul
                    style={bulletListStyle}
                    className="ml-4 block list-disc text-[0.95em] leading-[var(--rb-line-height,1.45)] text-gray-700"
                  >
                    {visibleBulletEntries.map(({ bullet, idx }) => (
                      <li key={idx} data-rb-bullet={idx}>
                        {bullet}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </section>
      );
    }

    if (id === "education") {
      const items = filterEntries(visibleEducation);
      if (items.length === 0) return null;
      return (
        <section
          key="education"
          data-rb-section="education"
          className="resume-section-block"
        >
          <SectionHeading
            title="Education"
            style={sectionHeadingStyle}
            continuation={sectionSlice?.continuation}
          />
          {items.map(({ item: edu }) => {
            const yearText = formatResumeDateRange(edu);
            const scoreLine = edu.metadata.gpa_or_score;
            const instituteLine = [edu.subtitle, edu.location]
              .filter(Boolean)
              .join(", ");
            const bulletNotes = edu.bullets.filter(Boolean);

            return (
              <div
                key={edu.id}
                data-rb-entry={edu.id}
                style={entryBlockStyle}
                className="resume-entry-block last:!mb-0"
              >
                <h3 className="text-[1em] leading-[var(--rb-line-height,1.45)] font-bold text-black">
                  {edu.title}
                </h3>
                {instituteLine ? (
                  <div className="text-[0.95em] font-semibold leading-[var(--rb-line-height,1.45)] text-slate-800">
                    {instituteLine}
                  </div>
                ) : null}
                {scoreLine ? (
                  <div className="text-[0.95em] leading-[var(--rb-line-height,1.45)] text-slate-600">
                    {scoreLine}
                  </div>
                ) : null}
                {bulletNotes.length > 0 ? (
                  scoreLine ? (
                    <ul
                      style={bulletListStyle}
                      className="ml-4 block list-disc text-[0.92em] leading-[var(--rb-line-height,1.45)] text-gray-700"
                    >
                      {bulletNotes.map((b, idx) => (
                        <li key={idx} data-rb-bullet={idx}>
                          {b}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="text-[0.95em] leading-[var(--rb-line-height,1.45)] text-slate-600">
                      {bulletNotes.join(" · ")}
                    </div>
                  )
                ) : null}
                {yearText ? (
                  <div className="text-[0.9em] italic tabular-nums leading-[var(--rb-line-height,1.45)] text-slate-500">
                    {yearText}
                  </div>
                ) : null}
              </div>
            );
          })}
        </section>
      );
    }

    if (id === "skills") {
      const items = filterEntries(visibleSkills);
      if (items.length === 0) return null;
      return (
        <section
          key="skills"
          data-rb-section="skills"
          className="resume-section-block"
        >
          <SectionHeading
            title="Technical Skills"
            style={sectionHeadingStyle}
            continuation={sectionSlice?.continuation}
          />
          {items.map(({ item: cat }) => (
            <div
              key={cat.id}
              data-rb-entry={cat.id}
              style={entryBlockStyle}
              className="resume-entry-block last:!mb-0"
            >
              {cat.title ? (
                <span className="mb-1 block text-[0.98em] font-bold leading-[var(--rb-line-height,1.45)] text-[var(--resume-accent)]">
                  {cat.title}
                </span>
              ) : null}
              <div style={skillRowStyle} className="flex flex-wrap">
                {cat.tags.map((skill, idx) =>
                  skill ? (
                    <span
                      key={`${skill}-${idx}`}
                      className="h-fit rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[0.94em] font-medium leading-none text-slate-700"
                    >
                      {skill}
                    </span>
                  ) : null
                )}
              </div>
            </div>
          ))}
        </section>
      );
    }

    if (id === "certifications") {
      const items = filterEntries(visibleCertifications);
      if (items.length === 0) return null;
      return (
        <section
          key="certifications"
          data-rb-section="certifications"
          className="resume-section-block"
        >
          <SectionHeading
            title="Certifications"
            style={sectionHeadingStyle}
            continuation={sectionSlice?.continuation}
          />
          {items.map(({ item: cert, slice: entrySlice }) => {
            const certDate = formatResumeDateRange(cert);
            const issuer = cert.metadata.issuer || cert.subtitle;
            const bStart = entrySlice?.bulletStart ?? 0;
            const bEnd = entrySlice?.bulletEnd ?? cert.bullets.length;
            const visibleBulletEntries = cert.bullets
              .map((b, idx) => ({ b, idx }))
              .slice(bStart, bEnd)
              .filter((x) => Boolean(x.b));
            return (
              <div
                key={cert.id}
                data-rb-entry={cert.id}
                style={entryBlockStyle}
                className="resume-entry-block last:!mb-0"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <h3 className="text-[1.02em] leading-[var(--rb-line-height,1.45)] font-bold text-black">
                    {cert.title}
                    {entrySlice?.continuation ? (
                      <span className="ml-1.5 text-[0.88em] font-medium text-slate-400">
                        (cont.)
                      </span>
                    ) : null}
                  </h3>
                  {!entrySlice?.continuation && certDate ? (
                    <span className="shrink-0 text-[0.9em] italic tabular-nums text-slate-500">
                      {certDate}
                    </span>
                  ) : null}
                </div>
                {!entrySlice?.continuation && issuer ? (
                  <div className="text-[0.98em] font-semibold leading-[var(--rb-line-height,1.45)] text-slate-800">
                    {issuer}
                  </div>
                ) : null}
                {!entrySlice?.continuation && cert.metadata.credential_id ? (
                  <div className="text-[0.88em] text-slate-500">
                    Credential ID: {cert.metadata.credential_id}
                  </div>
                ) : null}
                {visibleBulletEntries.length > 0 ? (
                  <ul
                    style={bulletListStyle}
                    className="ml-4 mt-1 block list-disc text-[0.95em] leading-[var(--rb-line-height,1.45)] text-gray-700"
                  >
                    {visibleBulletEntries.map(({ b, idx }) => (
                      <li key={idx} data-rb-bullet={idx}>
                        {b}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </section>
      );
    }

    if (id === "achievements") {
      const items = filterEntries(visibleAchievements);
      if (items.length === 0) return null;
      return (
        <section
          key="achievements"
          data-rb-section="achievements"
          className="resume-section-block"
        >
          <SectionHeading
            title="Achievements"
            style={sectionHeadingStyle}
            continuation={sectionSlice?.continuation}
          />
          {items.map(({ item: ach, slice: entrySlice }) => {
            const achDate = formatResumeDateRange(ach);
            const bStart = entrySlice?.bulletStart ?? 0;
            const bEnd = entrySlice?.bulletEnd ?? ach.bullets.length;
            const visibleBulletEntries = ach.bullets
              .map((b, idx) => ({ b, idx }))
              .slice(bStart, bEnd)
              .filter((x) => Boolean(x.b));
            return (
              <div
                key={ach.id}
                data-rb-entry={ach.id}
                style={entryBlockStyle}
                className="resume-entry-block last:!mb-0"
              >
                <div className="flex flex-wrap items-baseline justify-between gap-x-2">
                  <h3 className="text-[1em] leading-[var(--rb-line-height,1.45)] font-bold text-black">
                    {ach.title}
                    {entrySlice?.continuation ? (
                      <span className="ml-1.5 text-[0.88em] font-medium text-slate-400">
                        (cont.)
                      </span>
                    ) : null}
                  </h3>
                  {!entrySlice?.continuation && achDate ? (
                    <span className="shrink-0 text-[0.9em] italic tabular-nums text-slate-500">
                      {achDate}
                    </span>
                  ) : null}
                </div>
                {!entrySlice?.continuation && ach.subtitle ? (
                  <div className="text-[0.94em] font-medium text-slate-700">
                    {ach.subtitle}
                  </div>
                ) : null}
                {visibleBulletEntries.length > 0 ? (
                  <ul
                    style={bulletListStyle}
                    className="ml-4 mt-1 block list-disc text-[0.95em] leading-[var(--rb-line-height,1.45)] text-gray-700"
                  >
                    {visibleBulletEntries.map(({ b, idx }) => (
                      <li key={idx} data-rb-bullet={idx}>
                        {b}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            );
          })}
        </section>
      );
    }

    if (id === "languages") {
      return (
        <section
          key="languages"
          data-rb-section="languages"
          className="resume-section-block"
        >
          <SectionHeading
            title="Languages"
            style={sectionHeadingStyle}
            continuation={sectionSlice?.continuation}
          />
          <div
            data-rb-entry="languages-body"
            style={skillRowStyle}
            className="flex flex-wrap"
          >
            {visibleLanguages.map((lang, idx) => (
              <span
                key={`${lang.name}-${idx}`}
                className="rounded border border-slate-200 bg-slate-100 px-2 py-0.5 text-[0.94em] font-medium leading-[1.35] text-slate-700"
              >
                {lang.name}
                {lang.proficiency ? ` (${lang.proficiency})` : ""}
              </span>
            ))}
          </div>
        </section>
      );
    }

    if (id === "links") {
      const portfolioNorm = normalizeImportedUrl(contact.portfolio_url);
      const sectionTitle =
        visibleLinks.length === 1 && portfolioNorm === visibleLinks[0].url
          ? "Portfolio"
          : "Links";
      return (
        <section
          key="links"
          data-rb-section="links"
          className="resume-section-block"
        >
          <SectionHeading
            title={sectionTitle}
            style={sectionHeadingStyle}
            continuation={sectionSlice?.continuation}
          />
          <div data-rb-entry="links-body" className="block min-w-0">
            {visibleLinks.map((link, idx) =>
              interactiveLinks ? (
                <a
                  key={`${idx}-${link.url}`}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={link.label}
                  style={
                    idx > 0
                      ? { marginTop: "calc(var(--rb-bullet-gap, 4px) * 1.15)" }
                      : undefined
                  }
                  className="block w-fit max-w-full break-words border-b border-dotted border-[var(--resume-accent)] text-[0.96em] font-semibold text-[var(--resume-accent)] no-underline hover:opacity-80"
                >
                  {link.display}
                </a>
              ) : (
                <span
                  key={`${idx}-${link.url}`}
                  style={
                    idx > 0
                      ? { marginTop: "calc(var(--rb-bullet-gap, 4px) * 1.15)" }
                      : undefined
                  }
                  className="block w-fit max-w-full break-words border-b border-dotted border-[var(--resume-accent)] text-[0.96em] font-semibold text-[var(--resume-accent)]"
                >
                  {link.display}
                </span>
              )
            )}
          </div>
        </section>
      );
    }

    const custom = content.custom_sections?.find((s) => s.id === id);
    if (!custom || custom.entries.length === 0) return null;
    const customItems = filterEntries(custom.entries);
    if (customItems.length === 0) return null;
    return (
      <section
        key={custom.id}
        data-rb-section={custom.id}
        className="resume-section-block"
      >
        <SectionHeading
          title={resumeSectionName(content, custom.id)}
          style={sectionHeadingStyle}
          continuation={sectionSlice?.continuation}
        />
        {customItems.map(({ item: entry }) => (
          <div
            key={entry.id}
            data-rb-entry={entry.id}
            style={entryBlockStyle}
            className="resume-entry-block last:!mb-0"
          >
            {entry.title ? (
              <h3 className="text-[1em] leading-[1.35] font-bold text-black">
                {entry.title}
              </h3>
            ) : null}
            {entry.description ? (
              <p className="whitespace-pre-wrap text-[0.95em] leading-[var(--rb-line-height,1.45)] text-gray-700">
                {entry.description}
              </p>
            ) : null}
          </div>
        ))}
      </section>
    );
  };

  const includeHeader = pageSlice ? pageSlice.includeHeader : true;
  const articleClasses = className
    ? className
    : pageSlice
      ? "resume-container resume-page shrink-0 bg-white text-left text-gray-800 shadow-2xl [overflow-wrap:anywhere] print:min-h-0 print:shadow-none"
      : "resume-container resume-page-sheet shrink-0 bg-white text-left text-gray-800 shadow-2xl [overflow-wrap:anywhere] print:min-h-0 print:shadow-none";

  return (
    <article
      data-template="classic"
      data-paper={paperSize}
      data-spacing={spacingMode}
      data-typeface={layout.font}
      data-multipage={multipage ? "true" : "false"}
      data-page-number={pageSlice?.pageNumber ?? 1}
      style={containerStyle}
      aria-label={
        ariaLabel ??
        (pageSlice && pageSlice.pageNumber > 1
          ? `Resume document page ${pageSlice.pageNumber}`
          : "Resume document")
      }
      className={articleClasses}
    >
      <div
        className="resume-content-measure block w-full"
        style={measureStyle}
      >
        {/* Header (Portfolio System faithful structure, zero responsive column collapse or duplicate banner) */}
        {includeHeader ? (
          <div
            data-rb-header="true"
            style={headerStyle}
            className="resume-header-block flex flex-row items-start justify-between gap-3 border-b-2 border-slate-800"
          >
            <div className="min-w-0 flex-1">
              <NameTag
                style={nameStyle}
                className="font-bold uppercase tracking-wider text-slate-800"
              >
                {contact.full_name.trim() || "Your Name"}
              </NameTag>
              <div className="flex flex-wrap gap-x-4 gap-y-1.5 text-[0.95em] font-medium text-slate-600">
                {contact.location ? (
                  <div className="flex min-w-0 items-center gap-1.5">
                    <MapPin
                      aria-hidden="true"
                      className="h-[0.95em] w-[0.95em] shrink-0 text-[var(--resume-accent)]"
                    />
                    <span>{contact.location}</span>
                  </div>
                ) : null}
                {contact.phone ? (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Phone
                      aria-hidden="true"
                      className="h-[0.95em] w-[0.95em] shrink-0 text-[var(--resume-accent)]"
                    />
                    <span className="tabular-nums">{contact.phone}</span>
                  </div>
                ) : null}
                {contact.email ? (
                  <div className="flex min-w-0 items-center gap-1.5 break-all">
                    <Mail
                      aria-hidden="true"
                      className="h-[0.95em] w-[0.95em] shrink-0 text-[var(--resume-accent)]"
                    />
                    {interactiveLinks ? (
                      <a
                        href={`mailto:${contact.email}`}
                        className="min-w-0 break-all text-inherit no-underline hover:underline"
                      >
                        {contact.email}
                      </a>
                    ) : (
                      <span className="min-w-0 break-all">{contact.email}</span>
                    )}
                  </div>
                ) : null}
              </div>
            </div>

            {qrUrl ? (
              <div className="ml-4 h-[72px] w-[72px] shrink-0 border border-[var(--resume-accent)]/20 bg-white p-1">
                <QRCodeSVG
                  value={qrUrl}
                  size={64}
                  level="M"
                  fgColor="#0f172a"
                  bgColor="#ffffff"
                  title="Portfolio QR"
                  className="block h-full w-full"
                />
              </div>
            ) : null}
          </div>
        ) : null}

        {/* Two-Column Body (63% Left / 37% Right — matches Portfolio System source) */}
        <div
          style={{
            columnGap:
              hasLeftColumn && hasRightColumn
                ? "var(--rb-col-gap, 24px)"
                : undefined,
          }}
          className={
            hasLeftColumn && hasRightColumn
              ? "grid grid-cols-[minmax(0,63fr)_minmax(0,37fr)] items-start"
              : "grid grid-cols-1 items-start"
          }
        >
          {hasLeftColumn ? (
            <div className="min-w-0">
              <div data-rb-col="left" className="block min-w-0">
                {pageSlice
                  ? pageSlice.leftSections.map((sec) =>
                      renderSection(sec.sectionId, sec)
                    )
                  : leftSectionIds.map((id) => renderSection(id))}
              </div>
            </div>
          ) : null}

          {hasRightColumn ? (
            <div className="min-w-0">
              <div data-rb-col="right" className="block min-w-0">
                {pageSlice
                  ? pageSlice.rightSections.map((sec) =>
                      renderSection(sec.sectionId, sec)
                    )
                  : rightSectionIds.map((id) => renderSection(id))}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </article>
  );
}
