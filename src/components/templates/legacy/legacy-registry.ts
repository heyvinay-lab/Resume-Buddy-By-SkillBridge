import type { PaperSize, ResumeLayout, ResumeTemplateId, TemplateAtsTier } from "@/types/resume";

export interface LegacyTemplateSpec {
  id: ResumeTemplateId;
  name: string;
  format: "A4";
  supportedPaperSizes: readonly PaperSize[];
  columns: number;
  category: "Portfolio Two-Column" | "ATS-First Single Column" | "Editorial";
  atsTier: TemplateAtsTier;
  atsCompatibilityNote: string;
  limitations: string;
  recommendedFor: string;
  defaultTypeface: ResumeLayout["font"];
  defaultAccent: string;
  description: string;
  implemented: boolean;
}

/** Preserved inactive snapshot of the 8 legacy Resume Buddy templates. */
const LEGACY_TEMPLATE_SEEDS: readonly Omit<
  LegacyTemplateSpec,
  "format" | "supportedPaperSizes" | "implemented"
>[] = [
  {
    id: "portfolio-v1",
    name: "Portfolio Two-Column A4",
    columns: 2,
    category: "Portfolio Two-Column",
    atsTier: "two-column",
    atsCompatibilityNote:
      "Modern column-aware parsers read Left -> Right columns cleanly; some legacy ATS tools prefer single-column layouts.",
    limitations:
      "Uses two columns (64/36 split). Switch to Classic ATS or Modern Professional for strict legacy single-column portals.",
    recommendedFor: "Product builders, engineers & designers sharing portfolio links or QR codes",
    defaultTypeface: "default",
    defaultAccent: "#4c237a",
    description:
      "Editorial two-column layout with scannable sections, vertical divider, and an optional portfolio QR code.",
  },
  {
    id: "classic-ats",
    name: "Classic ATS",
    columns: 1,
    category: "ATS-First Single Column",
    atsTier: "ats-first",
    atsCompatibilityNote:
      "Single-column linear flow with standard ATS section headings, selectable hyperlinks, and grayscale ink contrast.",
    limitations: "Prioritizes pure parsing reliability over decorative styling or two-column density.",
    recommendedFor: "Enterprise portals, Workday/Taleo/Greenhouse, and general applications",
    defaultTypeface: "default",
    defaultAccent: "#0f172a",
    description:
      "Single-column ATS standard with crisp headings, aligned dates, and predictable reading order.",
  },
  {
    id: "modern-professional",
    name: "Modern Professional",
    columns: 1,
    category: "ATS-First Single Column",
    atsTier: "ats-first",
    atsCompatibilityNote:
      "Single-column linear DOM with split header metadata and clean structured work history.",
    limitations: "Header contact sits opposite the name on print/screen, kept linear in text extraction.",
    recommendedFor: "Mid-to-senior corporate, product, operations & consulting roles",
    defaultTypeface: "default",
    defaultAccent: "#1e3a5f",
    description:
      "Refined navy-accent split header paired with structured linear single-column experience blocks.",
  },
  {
    id: "minimal",
    name: "Minimal",
    columns: 1,
    category: "Editorial",
    atsTier: "ats-first",
    atsCompatibilityNote:
      "Clean single-column hierarchy without pill boxes, tables, or heavy borders.",
    limitations: "Quiet typographic hierarchy looks best with concise, well-edited bullets.",
    recommendedFor: "Designers, writers, analysts & candidates preferring restrained Swiss typography",
    defaultTypeface: "default",
    defaultAccent: "#18181b",
    description:
      "Swiss-inspired whitespace, crisp hairline rules, and chip-free typographic skill lines.",
  },
  {
    id: "executive",
    name: "Executive",
    columns: 1,
    category: "Editorial",
    atsTier: "ats-first",
    atsCompatibilityNote:
      "Single-column linear serif hierarchy leading with Summary, Achievements, and Leadership Experience.",
    limitations: "Serif typeface and prominent leadership framing suit multi-year track records.",
    recommendedFor: "Directors, VPs, senior leads & academic-executive candidates",
    defaultTypeface: "serif",
    defaultAccent: "#1e293b",
    description:
      "Authoritative Source Serif typography, centered nameplate with double rule, and achievement lead.",
  },
  {
    id: "technical",
    name: "Technical",
    columns: 1,
    category: "ATS-First Single Column",
    atsTier: "ats-first",
    atsCompatibilityNote:
      "Single-column linear flow with monospace date/stack metadata and skills prioritized at the top.",
    limitations: "Optimized for technical stacks, repositories, and engineering impact.",
    recommendedFor: "Software engineers, DevOps, data & security practitioners",
    defaultTypeface: "default",
    defaultAccent: "#0f4c5c",
    description:
      "Engineering spec-sheet hierarchy elevating core skills, live project links, and clean tabular dates.",
  },
  {
    id: "student",
    name: "Student and Fresher",
    columns: 1,
    category: "ATS-First Single Column",
    atsTier: "ats-first",
    atsCompatibilityNote:
      "Single-column linear layout placing Education, GPA, Coursework, and Projects immediately below Summary.",
    limitations: "Leads with academics and projects before experience; switch templates once experience grows.",
    recommendedFor: "University students, recent graduates, internships & entry-level roles",
    defaultTypeface: "default",
    defaultAccent: "#334155",
    description:
      "Education- and project-first single-column layout highlighting degrees, GPAs, and internships.",
  },
  {
    id: "creative",
    name: "Creative Professional",
    columns: 2,
    category: "Portfolio Two-Column",
    atsTier: "two-column",
    atsCompatibilityNote:
      "Two-column showcase built with grayscale-safe architectural rules and real selectable text.",
    limitations:
      "Two-column layout puts Projects above Experience and secondary metadata in a sidebar.",
    recommendedFor: "UX/UI designers, frontend creatives, portfolio roles & direct recruiter outreach",
    defaultTypeface: "default",
    defaultAccent: "#312e81",
    description:
      "Architectural two-column showcase with high-contrast monochrome-safe header and project focus.",
  },
];

export const LEGACY_TEMPLATE_REGISTRY: readonly LegacyTemplateSpec[] =
  LEGACY_TEMPLATE_SEEDS.map((template) => ({
    ...template,
    format: "A4" as const,
    supportedPaperSizes: ["a4", "letter"] as readonly PaperSize[],
    implemented: false,
  }));
