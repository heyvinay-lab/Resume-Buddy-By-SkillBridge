import {
  AlignmentType,
  BorderStyle,
  Document,
  ExternalHyperlink,
  HeadingLevel,
  LevelFormat,
  Packer,
  Paragraph,
  TabStopType,
  TextRun,
} from "docx";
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
  TailoredResumeContent,
} from "@/types/resume";

const BULLET_REF = "resume-bullets";
const DXA_PER_MM = 1440 / 25.4;

function mmToDxa(mm: number): number {
  return Math.round(mm * DXA_PER_MM);
}

function normalizeHex(raw: string | undefined, fallback: string): string {
  const source = (raw || fallback).trim().replace(/^#/, "");
  if (/^[0-9a-fA-F]{6}$/.test(source)) {
    return source.toUpperCase();
  }
  if (/^[0-9a-fA-F]{3}$/.test(source)) {
    return source
      .split("")
      .map((ch) => ch + ch)
      .join("")
      .toUpperCase();
  }
  return fallback.replace(/^#/, "").toUpperCase();
}

function resolveDocxFontFamily(
  templateId: ResumeTemplateId,
  layoutFont: string | undefined
): string {
  if (layoutFont === "mono") return "Consolas";
  if (layoutFont === "serif" || templateId === "executive") {
    return "Georgia";
  }
  return "Calibri";
}

function splitParagraphLines(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function buildSectionHeading(title: string, accentHex: string): Paragraph {
  return new Paragraph({
    heading: HeadingLevel.HEADING_1,
    keepNext: true,
    spacing: { before: 180, after: 80 },
    border: {
      bottom: {
        color: accentHex,
        space: 3,
        style: BorderStyle.SINGLE,
        size: 6,
      },
    },
    children: [
      new TextRun({
        text: title.toUpperCase(),
        bold: true,
        color: accentHex,
      }),
    ],
  });
}

function buildBulletParagraph(text: string, bodyHalfPts: number): Paragraph {
  return new Paragraph({
    numbering: { reference: BULLET_REF, level: 0 },
    spacing: { before: 0, after: 45, line: 276 },
    children: [
      new TextRun({
        text: text.trim(),
        size: bodyHalfPts,
        color: "1E293B",
      }),
    ],
  });
}

function buildEntryParagraphs(
  item: MasterBankItem,
  section: EntrySection,
  contentWidthDxa: number,
  bodyHalfPts: number,
  accentHex: string
): Paragraph[] {
  const out: Paragraph[] = [];
  const dates = formatResumeDateRange(item);

  if (section === "skills") {
    const cleanTags = item.tags.filter(Boolean);
    const skillChildren: TextRun[] = [];
    if (item.title.trim()) {
      skillChildren.push(
        new TextRun({
          text: `${item.title.trim()}${cleanTags.length ? ": " : ""}`,
          bold: true,
          size: bodyHalfPts,
          color: "0F172A",
        })
      );
    }
    if (cleanTags.length > 0) {
      skillChildren.push(
        new TextRun({
          text: cleanTags.join(", "),
          size: bodyHalfPts,
          color: "1E293B",
        })
      );
    }
    if (skillChildren.length > 0) {
      out.push(
        new Paragraph({
          spacing: { before: 40, after: 45, line: 276 },
          children: skillChildren,
        })
      );
    }
    for (const bullet of item.bullets) {
      if (bullet.trim()) {
        out.push(buildBulletParagraph(bullet, bodyHalfPts));
      }
    }
    return out;
  }

  const headingTitle =
    section === "projects"
      ? formatProjectHeading(item.title, item.subtitle)
      : item.title.trim();
  const projectHref =
    section === "projects" ? safeResumeUrl(item.metadata.live_url) : undefined;

  const headingChildren: Array<TextRun | ExternalHyperlink> = [];
  if (headingTitle) {
    if (projectHref) {
      headingChildren.push(
        new ExternalHyperlink({
          link: projectHref,
          children: [
            new TextRun({
              text: headingTitle,
              bold: true,
              size: bodyHalfPts + 1,
              color: accentHex,
              underline: {},
            }),
          ],
        })
      );
    } else {
      headingChildren.push(
        new TextRun({
          text: headingTitle,
          bold: true,
          size: bodyHalfPts + 1,
          color: "0F172A",
        })
      );
    }
  }
  if (dates) {
    headingChildren.push(
      new TextRun({
        text: `\t${dates}`,
        size: Math.max(18, bodyHalfPts - 1),
        color: "475569",
      })
    );
  }

  if (headingChildren.length > 0) {
    out.push(
      new Paragraph({
        keepNext: true,
        spacing: { before: 100, after: 30 },
        tabStops: [{ type: TabStopType.RIGHT, position: contentWidthDxa }],
        children: headingChildren,
      })
    );
  }

  const subtitleParts = [
    section !== "projects" ? item.subtitle : null,
    item.location,
    item.metadata.issuer,
    item.metadata.gpa_or_score,
    item.metadata.credential_id,
  ].filter(Boolean);

  if (subtitleParts.length > 0) {
    out.push(
      new Paragraph({
        keepNext: item.bullets.some(Boolean),
        spacing: { before: 0, after: 35 },
        children: [
          new TextRun({
            text: subtitleParts.join(" · "),
            italics: true,
            size: Math.max(18, bodyHalfPts - 1),
            color: "475569",
          }),
        ],
      })
    );
  }

  const cleanTags = item.tags.filter(Boolean);
  if (cleanTags.length > 0) {
    out.push(
      new Paragraph({
        spacing: { before: 0, after: 35 },
        children: [
          new TextRun({
            text: cleanTags.join(" · "),
            size: Math.max(18, bodyHalfPts - 1),
            color: "475569",
          }),
        ],
      })
    );
  }

  for (const bullet of item.bullets) {
    if (bullet.trim()) {
      out.push(buildBulletParagraph(bullet, bodyHalfPts));
    }
  }

  return out;
}

/**
 * Builds a clean, single-column semantic `.docx` document preserving all visible
 * resume fields, headings, bullet numbering, paper size (`A4` / `US Letter`), and
 * clickable links for ATS and Word compatibility.
 */
export function buildResumeDocxDocument(
  content: TailoredResumeContent,
  templateId: ResumeTemplateId
): Document {
  const layout = content.layout ?? DEFAULT_RESUME_LAYOUT;
  const paperSize = resolvePaperSize(layout);
  const templateSpec = TEMPLATE_REGISTRY.find((spec) => spec.id === templateId);
  const accentHex = normalizeHex(
    layout.accent_color &&
      layout.accent_color.toLowerCase() !==
        DEFAULT_RESUME_LAYOUT.accent_color.toLowerCase()
      ? layout.accent_color
      : templateSpec?.defaultAccent,
    "0F172A"
  );
  const fontFamily = resolveDocxFontFamily(templateId, layout.font);
  const basePts = Math.min(12, Math.max(9.5, layout.font_size || 10.5));
  const bodyHalfPts = Math.round(basePts * 2);

  const pageWidthDxa = paperSize === "letter" ? 12240 : 11906;
  const pageHeightDxa = paperSize === "letter" ? 15840 : 16838;
  const marginMm = Math.min(22, Math.max(12, layout.margin_mm || 15));
  const marginDxa = mmToDxa(marginMm);
  const contentWidthDxa = pageWidthDxa - marginDxa * 2;

  const children: Paragraph[] = [];
  const { contact } = content;

  // Candidate Name
  children.push(
    new Paragraph({
      heading: HeadingLevel.TITLE,
      spacing: { before: 0, after: 60 },
      children: [
        new TextRun({
          text: contact.full_name.trim() || "Your Name",
          bold: true,
          size: 38,
          color: "0F172A",
        }),
      ],
    })
  );

  // Contact line + real clickable hyperlinks
  const contactRuns: Array<TextRun | ExternalHyperlink> = [];
  const pushSeparator = () => {
    if (contactRuns.length > 0) {
      contactRuns.push(
        new TextRun({
          text: "  |  ",
          size: Math.max(18, bodyHalfPts - 1),
          color: "64748B",
        })
      );
    }
  };

  if (contact.location?.trim()) {
    pushSeparator();
    contactRuns.push(
      new TextRun({
        text: contact.location.trim(),
        size: Math.max(18, bodyHalfPts - 1),
        color: "334155",
      })
    );
  }
  if (contact.phone?.trim()) {
    pushSeparator();
    contactRuns.push(
      new TextRun({
        text: contact.phone.trim(),
        size: Math.max(18, bodyHalfPts - 1),
        color: "334155",
      })
    );
  }
  if (contact.email?.trim()) {
    pushSeparator();
    const cleanEmail = contact.email.trim();
    const emailHref = safeResumeUrl(`mailto:${cleanEmail}`);
    if (emailHref) {
      contactRuns.push(
        new ExternalHyperlink({
          link: emailHref,
          children: [
            new TextRun({
              text: cleanEmail,
              size: Math.max(18, bodyHalfPts - 1),
              color: accentHex,
              underline: {},
            }),
          ],
        })
      );
    } else {
      contactRuns.push(
        new TextRun({
          text: cleanEmail,
          size: Math.max(18, bodyHalfPts - 1),
          color: "334155",
        })
      );
    }
  }

  for (const link of collectSafeResumeLinks(contact)) {
    pushSeparator();
    contactRuns.push(
      new ExternalHyperlink({
        link: link.url,
        children: [
          new TextRun({
            text: link.display,
            size: Math.max(18, bodyHalfPts - 1),
            color: accentHex,
            underline: {},
          }),
        ],
      })
    );
  }

  if (contactRuns.length > 0) {
    children.push(
      new Paragraph({
        spacing: { before: 0, after: 140 },
        children: contactRuns,
      })
    );
  }

  const hidden = new Set(layout.hidden_sections ?? []);
  const orderedSectionIds = resumeSectionIds(content, templateId).filter(
    (id) => !hidden.has(id)
  );

  for (const sectionId of orderedSectionIds) {
    if (sectionId === "summary") {
      const lines = splitParagraphLines(content.summary);
      if (lines.length === 0) continue;
      children.push(buildSectionHeading("Professional Summary", accentHex));
      for (const line of lines) {
        children.push(
          new Paragraph({
            spacing: { before: 20, after: 60, line: 276 },
            children: [
              new TextRun({
                text: line,
                size: bodyHalfPts,
                color: "1E293B",
              }),
            ],
          })
        );
      }
      continue;
    }

    if (sectionId === "languages") {
      const valid = content.languages.filter((lang) => lang.name.trim());
      if (valid.length === 0) continue;
      children.push(buildSectionHeading("Languages", accentHex));
      children.push(
        new Paragraph({
          spacing: { before: 20, after: 60 },
          children: [
            new TextRun({
              text: valid
                .map((lang) =>
                  [lang.name.trim(), lang.proficiency.trim()]
                    .filter(Boolean)
                    .join(" — ")
                )
                .join("  ·  "),
              size: bodyHalfPts,
              color: "1E293B",
            }),
          ],
        })
      );
      continue;
    }

    if (Object.hasOwn(ENTRY_SECTIONS, sectionId)) {
      const section = sectionId as EntrySection;
      const entries = (content[section] ?? []).filter(
        (item) =>
          item.metadata.visible !== false &&
          (item.title ||
            item.subtitle ||
            item.bullets.some(Boolean) ||
            item.tags.some(Boolean))
      );
      if (entries.length === 0) continue;

      children.push(
        buildSectionHeading(resumeSectionName(content, sectionId), accentHex)
      );
      for (const item of entries) {
        children.push(
          ...buildEntryParagraphs(
            item,
            section,
            contentWidthDxa,
            bodyHalfPts,
            accentHex
          )
        );
      }
      continue;
    }

    const custom = content.custom_sections?.find((sec) => sec.id === sectionId);
    if (!custom || custom.entries.length === 0) continue;
    children.push(buildSectionHeading(custom.title || "Additional", accentHex));
    for (const entry of custom.entries) {
      if (entry.title.trim()) {
        children.push(
          new Paragraph({
            keepNext: Boolean(entry.description.trim()),
            spacing: { before: 80, after: 30 },
            children: [
              new TextRun({
                text: entry.title.trim(),
                bold: true,
                size: bodyHalfPts + 1,
                color: "0F172A",
              }),
            ],
          })
        );
      }
      for (const line of splitParagraphLines(entry.description)) {
        children.push(
          new Paragraph({
            spacing: { before: 0, after: 50, line: 276 },
            children: [
              new TextRun({
                text: line,
                size: bodyHalfPts,
                color: "1E293B",
              }),
            ],
          })
        );
      }
    }
  }

  return new Document({
    creator: "Resume Buddy by SkillBridge",
    title: `${contact.full_name.trim() || "Resume"} - Resume`,
    description: `Generated with ${templateSpec?.name ?? templateId}`,
    styles: {
      default: {
        document: {
          run: {
            font: fontFamily,
            size: bodyHalfPts,
            color: "1E293B",
          },
          paragraph: {
            spacing: { after: 60, line: 276 },
          },
        },
      },
      paragraphStyles: [
        {
          id: "Title",
          name: "Title",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: {
            font: fontFamily,
            size: 38,
            bold: true,
            color: "0F172A",
          },
        },
        {
          id: "Heading1",
          name: "Heading 1",
          basedOn: "Normal",
          next: "Normal",
          quickFormat: true,
          run: {
            font: fontFamily,
            size: Math.min(26, bodyHalfPts + 2),
            bold: true,
            color: accentHex,
          },
        },
      ],
    },
    numbering: {
      config: [
        {
          reference: BULLET_REF,
          levels: [
            {
              level: 0,
              format: LevelFormat.BULLET,
              text: "\u2022",
              alignment: AlignmentType.LEFT,
              style: {
                paragraph: {
                  indent: { left: 360, hanging: 180 },
                },
              },
            },
          ],
        },
      ],
    },
    sections: [
      {
        properties: {
          page: {
            size: {
              width: pageWidthDxa,
              height: pageHeightDxa,
            },
            margin: {
              top: marginDxa,
              right: marginDxa,
              bottom: marginDxa,
              left: marginDxa,
            },
          },
        },
        children,
      },
    ],
  });
}

export async function exportResumeDocxBytes(
  content: TailoredResumeContent,
  templateId: ResumeTemplateId
): Promise<Uint8Array> {
  const doc = buildResumeDocxDocument(content, templateId);
  const blob = await Packer.toBlob(doc);
  return new Uint8Array(await blob.arrayBuffer());
}

export async function downloadResumeDocx(
  content: TailoredResumeContent,
  templateId: ResumeTemplateId,
  filenameBase?: string
): Promise<string> {
  const doc = buildResumeDocxDocument(content, templateId);
  const blob = await Packer.toBlob(doc);
  const safeBase =
    (filenameBase || content.contact.full_name || "resume")
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "resume";
  const fileName = `${safeBase}.docx`;

  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = fileName;
  anchor.rel = "noopener";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
  return fileName;
}
