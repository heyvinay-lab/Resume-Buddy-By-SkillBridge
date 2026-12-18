import type { CSSProperties } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  collectSafeResumeLinks,
  formatProjectHeading,
  formatResumeDateRange,
} from "@/components/templates/formatters";
import { TEMPLATE_REGISTRY } from "@/components/templates/registry";
import { resolvePaperSize } from "@/lib/resume/auto-fit";
import {
  DEFAULT_RESUME_LAYOUT,
  ENTRY_SECTIONS,
  resumeSectionIds,
  resumeSectionName,
  type EntrySection,
} from "@/lib/resume/document";
import { safeResumeUrl } from "@/lib/resume/links";
import type {
  MasterBankItem,
  ResumeTemplateId,
  SpacingMode,
  TailoredResumeContent,
} from "@/types/resume";

const RIGHT_COL_SECTIONS = new Set([
  "skills",
  "certifications",
  "achievements",
  "languages",
]);

const INLINE_PROSE_SKILL_TEMPLATES = new Set<ResumeTemplateId>([
  "modern-professional",
  "minimal",
  "executive",
  "student",
]);

function Entry({
  item,
  templateId,
  interactiveLinks,
  isSkillSection,
}: {
  item: MasterBankItem;
  templateId: ResumeTemplateId;
  interactiveLinks: boolean;
  isSkillSection?: boolean;
}) {
  const project = safeResumeUrl(item.metadata.live_url);
  const dates = formatResumeDateRange(item);
  const details = [
    item.subtitle,
    item.location,
    item.metadata.issuer,
    item.metadata.year_label,
    item.metadata.gpa_or_score,
    item.metadata.credential_id,
  ]
    .filter(Boolean)
    .join(" · ");

  const headingTitle =
    item.item_type === "project"
      ? formatProjectHeading(item.title, item.subtitle)
      : item.title;

  if (isSkillSection) {
    const cleanTags = item.tags.filter(Boolean);
    const useInlineProse = INLINE_PROSE_SKILL_TEMPLATES.has(templateId);
    return (
      <div className="resume-flow-entry resume-entry-block">
        {useInlineProse && cleanTags.length > 0 ? (
          <p className="text-[0.94em] leading-snug text-[#334155]">
            {item.title ? (
              <strong className="font-semibold text-[#0f172a]">
                {item.title}:{" "}
              </strong>
            ) : null}
            <span>{cleanTags.join(", ")}</span>
          </p>
        ) : (
          <>
            {item.title ? (
              <h3 className="resume-flow-skill-title">{item.title}</h3>
            ) : null}
            {cleanTags.length > 0 ? (
              <div className="resume-flow-skill-tags">
                {cleanTags.map((tag, idx) => (
                  <span key={`${tag}-${idx}`} className="resume-flow-skill-chip">
                    {tag}
                  </span>
                ))}
              </div>
            ) : null}
          </>
        )}
        {item.bullets.length > 0 ? (
          <ul className="list-disc pl-4">
            {item.bullets.map((bullet, index) =>
              bullet ? <li key={index}>{bullet}</li> : null
            )}
          </ul>
        ) : null}
      </div>
    );
  }

  return (
    <div className="resume-flow-entry resume-entry-block">
      <div className="resume-flow-entry-heading">
        <div className="min-w-0">
          <h3>
            {interactiveLinks && project ? (
              <a href={project} rel="noreferrer" target="_blank">
                {headingTitle}
              </a>
            ) : (
              headingTitle
            )}
          </h3>
          {item.item_type !== "project" && details ? (
            <p className="resume-flow-entry-subtitle">{details}</p>
          ) : null}
        </div>
        {dates ? <span>{dates}</span> : null}
      </div>
      {item.tags.some(Boolean) ? (
        <p className="resume-flow-tags">
          {item.tags.filter(Boolean).join(" · ")}
        </p>
      ) : null}
      {item.bullets.length > 0 ? (
        <ul className="list-disc pl-4">
          {item.bullets.map((bullet, index) =>
            bullet ? <li key={index}>{bullet}</li> : null
          )}
        </ul>
      ) : null}
    </div>
  );
}

export function StructuredTemplate({
  content,
  templateId,
  spacingMode,
  interactiveLinks,
  multipage = false,
  headingTag = "h2",
}: {
  content: TailoredResumeContent;
  templateId: ResumeTemplateId;
  spacingMode: SpacingMode;
  interactiveLinks: boolean;
  multipage?: boolean;
  headingTag?: "h1" | "h2";
}) {
  const layout = content.layout ?? DEFAULT_RESUME_LAYOUT;
  const paperSize = resolvePaperSize(layout);
  const templateSpec = TEMPLATE_REGISTRY.find((spec) => spec.id === templateId);
  const accentColor =
    layout.accent_color &&
    layout.accent_color.toLowerCase() !==
      DEFAULT_RESUME_LAYOUT.accent_color.toLowerCase()
      ? layout.accent_color
      : templateSpec?.defaultAccent ?? layout.accent_color;
  const { contact } = content;
  const sections = resumeSectionIds(content, templateId).filter(
    (id) => !layout.hidden_sections.includes(id)
  );

  const links = collectSafeResumeLinks(contact);

  const isManual = spacingMode === "standard" || spacingMode === "relaxed";
  const relaxedShift = spacingMode === "relaxed" && !content.layout ? 2 : 0;
  const fallbackPadPx = `${Math.round(
    Math.max(8, layout.margin_mm + relaxedShift) * (96 / 25.4)
  )}px`;
  const fallbackBaseFont = isManual
    ? `${Math.max(8.5, layout.font_size)}pt`
    : "10.5pt";
  const fallbackGap = `${Math.max(6, layout.section_gap + relaxedShift)}px`;

  const containerStyle = {
    "--resume-accent": accentColor,
    "--rb-base-font": fallbackBaseFont,
    "--resume-gap": `var(--rb-section-gap, ${fallbackGap})`,
  } as CSSProperties;

  const measureStyle: CSSProperties = {
    padding: `var(--rb-page-pad-y, ${isManual ? fallbackPadPx : "32px"}) var(--rb-page-pad-x, ${isManual ? fallbackPadPx : "34px"})`,
    fontSize: "calc(var(--rb-base-font, 10.5pt) * var(--rb-font-scale, 1))",
    lineHeight: "var(--rb-line-height, 1.42)",
  };

  const rawQr = safeResumeUrl(
    content.qr_target_url || contact.portfolio_url || contact.linkedin_url
  );
  const qrUrl =
    templateId === "portfolio-v1" && rawQr && /^https?:/i.test(rawQr)
      ? rawQr
      : undefined;
  const CandidateHeading = headingTag;

  const renderedSections = sections
    .map((id) => {
      let body = null;
      if (id === "summary") {
        body = content.summary ? (
          <p className="whitespace-pre-wrap">{content.summary}</p>
        ) : null;
      } else if (id === "languages") {
        const valid = content.languages.filter((lang) => lang.name);
        body =
          valid.length > 0 ? (
            <div className="resume-flow-skill-tags">
              {valid.map((lang, idx) => (
                <span key={`${lang.name}-${idx}`} className="resume-flow-skill-chip">
                  {[lang.name, lang.proficiency].filter(Boolean).join(" — ")}
                </span>
              ))}
            </div>
          ) : null;
      } else if (Object.hasOwn(ENTRY_SECTIONS, id)) {
        const entries = (content[id as EntrySection] ?? []).filter(
          (item) =>
            item.metadata.visible !== false &&
            (item.title ||
              item.subtitle ||
              item.bullets.some(Boolean) ||
              item.tags.some(Boolean))
        );
        body =
          entries.length > 0
            ? entries.map((item) => (
                <Entry
                  key={item.id}
                  item={item}
                  templateId={templateId}
                  interactiveLinks={interactiveLinks}
                  isSkillSection={id === "skills"}
                />
              ))
            : null;
      } else {
        const custom = content.custom_sections?.find((item) => item.id === id);
        body =
          custom && custom.entries.length > 0
            ? custom.entries.map((entry) => (
                <div key={entry.id} className="resume-flow-entry resume-entry-block">
                  {entry.title ? <h3>{entry.title}</h3> : null}
                  <p className="whitespace-pre-wrap">{entry.description}</p>
                </div>
              ))
            : null;
      }

      if (!body) return null;
      return {
        id,
        node: (
          <section key={id}>
            <h2>
              {id === "summary"
                ? "Summary"
                : id === "skills"
                  ? "Skills"
                  : resumeSectionName(content, id)}
            </h2>
            {body}
          </section>
        ),
      };
    })
    .filter((entry): entry is NonNullable<typeof entry> => entry !== null);

  const isTwoColumnTemplate =
    templateId === "creative" || templateId === "portfolio-v1";
  const leftColumnSections = isTwoColumnTemplate
    ? renderedSections.filter((s) => !RIGHT_COL_SECTIONS.has(s.id))
    : [];
  const rightColumnSections = isTwoColumnTemplate
    ? renderedSections.filter((s) => RIGHT_COL_SECTIONS.has(s.id))
    : [];
  const renderTwoColumns =
    isTwoColumnTemplate &&
    leftColumnSections.length > 0 &&
    rightColumnSections.length > 0;

  const addressList = (
    <address>
      {[contact.location, contact.phone, contact.email]
        .filter(Boolean)
        .map((value, index) => (
          <span key={index}>{value}</span>
        ))}
      {links.map((link, index) =>
        interactiveLinks ? (
          <a key={index} href={link.url} rel="noreferrer" target="_blank">
            {link.display}
          </a>
        ) : (
          <span key={index}>{link.display}</span>
        )
      )}
    </address>
  );

  return (
    <article
      className="resume-container resume-page-sheet bg-white shadow-2xl [overflow-wrap:anywhere] dark:shadow-[0_14px_40px_-10px_rgba(0,0,0,0.75)] print:min-h-0 print:shadow-none"
      data-template={templateId}
      data-paper={paperSize}
      data-typeface={layout.font}
      data-spacing={spacingMode}
      data-multipage={multipage ? "true" : "false"}
      style={containerStyle}
      aria-label="Resume document"
    >
      <div
        className="resume-content-measure resume-flow"
        data-template={templateId}
        data-typeface={layout.font}
        style={measureStyle}
      >
        <header className="resume-flow-header">
          {templateId === "modern-professional" ? (
            <>
              <CandidateHeading>
                {contact.full_name || "Your Name"}
              </CandidateHeading>
              {addressList}
            </>
          ) : (
            <>
              <div className="min-w-0 flex-1">
                <CandidateHeading>
                  {contact.full_name || "Your Name"}
                </CandidateHeading>
                {addressList}
              </div>
              {qrUrl ? (
                <QRCodeSVG value={qrUrl} title="Portfolio QR code" size={64} />
              ) : null}
            </>
          )}
        </header>

        {renderTwoColumns ? (
          <div className="resume-flow-columns">
            <div className="resume-flow-col-cell">
              <div
                data-rb-col="left"
                className="resume-flow-col resume-flow-col-left"
              >
                {leftColumnSections.map((s) => s.node)}
              </div>
            </div>
            <div className="resume-flow-col-right-cell">
              <div
                data-rb-col="right"
                className="resume-flow-col resume-flow-col-right"
              >
                {rightColumnSections.map((s) => s.node)}
              </div>
            </div>
          </div>
        ) : (
          <div className="resume-flow-sections">
            {renderedSections.map((s) => s.node)}
          </div>
        )}
      </div>
    </article>
  );
}
