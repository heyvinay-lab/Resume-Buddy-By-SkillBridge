import type { CSSProperties } from "react";
import { QRCodeSVG } from "qrcode.react";
import { DEFAULT_RESUME_LAYOUT, ENTRY_SECTIONS, resumeSectionIds, resumeSectionName, type EntrySection } from "@/lib/resume/document";
import { formatLinkLabel, safeResumeUrl } from "@/lib/resume/links";
import type { MasterBankItem, ResumeTemplateId, SpacingMode, TailoredResumeContent } from "@/types/resume";

function Entry({ item, interactiveLinks }: { item: MasterBankItem; interactiveLinks: boolean }) {
  const project = safeResumeUrl(item.metadata.live_url);
  const dates = [item.start_date, item.is_current ? "Present" : item.end_date].filter(Boolean).join(" – ");
  const details = [item.subtitle, item.location, item.metadata.issuer, item.metadata.year_label, item.metadata.gpa_or_score, item.metadata.credential_id].filter(Boolean).join(" · ");
  return (
    <div className="resume-flow-entry">
      <div className="resume-flow-entry-heading">
        <div>
          <h3>{interactiveLinks && project ? <a href={project} rel="noreferrer" target="_blank">{item.title}</a> : item.title}</h3>
          {details && <p>{details}</p>}
        </div>
        {dates && <span>{dates}</span>}
      </div>
      {item.bullets.length > 0 && <ul className="list-disc pl-4">{item.bullets.map((bullet, index) => bullet && <li key={index}>{bullet}</li>)}</ul>}
      {item.tags.some(Boolean) && <p className="resume-flow-tags">{item.tags.filter(Boolean).join(" · ")}</p>}
    </div>
  );
}

export function StructuredTemplate({
  content, templateId, spacingMode, interactiveLinks,
}: {
  content: TailoredResumeContent;
  templateId: ResumeTemplateId;
  spacingMode: SpacingMode;
  interactiveLinks: boolean;
}) {
  const layout = content.layout ?? DEFAULT_RESUME_LAYOUT;
  const { contact } = content;
  const sections = resumeSectionIds(content, templateId).filter((id) => !layout.hidden_sections.includes(id));

  const links = [
    { label: "Portfolio", url: contact.portfolio_url },
    { label: "LinkedIn", url: contact.linkedin_url },
    { label: "GitHub", url: contact.github_url },
    ...(contact.social_links ?? []),
  ].flatMap(({ label, url }) => {
    const safe = safeResumeUrl(url);
    return safe ? [{ label, url: safe }] : [];
  });
  const density = spacingMode === "compact" ? -2 : spacingMode === "relaxed" ? 3 : 0;
  const style = {
    "--resume-margin": `${Math.max(6, layout.margin_mm + density)}mm`,
    "--resume-gap": `${layout.section_gap + density}px`,
    ...(content.layout ? { "--resume-accent": layout.accent_color, "--resume-font-size": `${layout.font_size}pt` } : {}),
  } as CSSProperties;
  const rawQr = safeResumeUrl(content.qr_target_url || contact.portfolio_url || contact.linkedin_url);
  const qrUrl = templateId === "portfolio-v1" && rawQr && /^https?:/i.test(rawQr) ? rawQr : undefined;

  return (
    <article className="resume-container resume-flow shadow-xl" data-template={templateId} data-typeface={layout.font} style={style} aria-label="Resume document">
      <header className="resume-flow-header">
        <div>
          <h2>{contact.full_name || "Your Name"}</h2>
          <address>
            {[contact.location, contact.phone, contact.email].filter(Boolean).map((value, index) => <span key={index}>{value}</span>)}
            {links.map(({ label, url }, index) => interactiveLinks
              ? <a key={index} href={url} rel="noreferrer" target="_blank">{label || formatLinkLabel(url)}</a>
              : <span key={index}>{label || formatLinkLabel(url)}</span>)}
          </address>
        </div>
        {qrUrl && <QRCodeSVG value={qrUrl} title="Portfolio QR code" size={64} />}
      </header>

      <div className="resume-flow-sections">
        {sections.map((id) => {
          let section;
          if (id === "summary") {
            section = content.summary && <p className="whitespace-pre-wrap">{content.summary}</p>;
          } else if (id === "languages") {
            section = content.languages.some((lang) => lang.name) && <p>{content.languages.filter((lang) => lang.name).map((lang) => [lang.name, lang.proficiency].filter(Boolean).join(" — ")).join(" · ")}</p>;
          } else if (Object.hasOwn(ENTRY_SECTIONS, id)) {
            const entries = (content[id as EntrySection] ?? []).filter((item) => item.metadata.visible !== false && (item.title || item.subtitle || item.bullets.some(Boolean) || item.tags.some(Boolean)));
            section = entries.length > 0 && entries.map((item) => <Entry key={item.id} item={item} interactiveLinks={interactiveLinks} />);
          } else {
            const custom = content.custom_sections?.find((item) => item.id === id);
            section = custom && custom.entries.length > 0 && custom.entries.map((entry) => (
              <div key={entry.id} className="resume-flow-entry">
                {entry.title && <h3>{entry.title}</h3>}
                <p className="whitespace-pre-wrap">{entry.description}</p>
              </div>
            ));
          }
          return section ? <section key={id}><h2>{id === "summary" ? "Summary" : id === "skills" ? "Skills" : resumeSectionName(content, id)}</h2>{section}</section> : null;
        })}
      </div>
    </article>
  );
}
