import type {
  ActiveResumeTemplateId,
  PaperSize,
  ResumeLayout,
  ResumeTemplateId,
  SpacingMode,
  TemplateAtsTier,
} from "@/types/resume";
import { ACTIVE_TEMPLATE_IDS, DEFAULT_TEMPLATE_ID } from "@/types/resume";

export { ACTIVE_TEMPLATE_IDS, DEFAULT_TEMPLATE_ID };

export type TemplateAvailability = "available" | "internal" | "deprecated";

export type TemplateCustomizationKey =
  | "font"
  | "font_size"
  | "heading_scale"
  | "line_height"
  | "margin_mm"
  | "section_gap"
  | "entry_gap"
  | "paragraph_gap"
  | "accent_color";

export interface ResumeTemplateSpec {
  id: ActiveResumeTemplateId;
  name: string;
  shortName: string;
  version: string;
  availability: TemplateAvailability;
  thumbnailVariant: "portfolio-two-column";
  format: "A4";
  supportedPaperSizes: readonly PaperSize[];
  supportedCustomizations: readonly TemplateCustomizationKey[];
  columns: number;
  category: "Portfolio Two-Column";
  atsTier: TemplateAtsTier;
  atsCompatibilityNote: string;
  limitations: string;
  recommendedFor: string;
  defaultTypeface: ResumeLayout["font"];
  defaultAccent: string;
  defaultConfig: {
    spacingMode: SpacingMode;
    paperSize: PaperSize;
    font: ResumeLayout["font"];
    accentColor: string;
  };
  description: string;
  implemented: boolean;
}

export const DEFAULT_RESUME_TEMPLATE_ID: ActiveResumeTemplateId = DEFAULT_TEMPLATE_ID;

export const TEMPLATE_REGISTRY: readonly ResumeTemplateSpec[] = [
  {
    id: DEFAULT_TEMPLATE_ID,
    name: "Portfolio Classic A4",
    shortName: "Portfolio Classic",
    version: "2.0.0",
    availability: "available",
    thumbnailVariant: "portfolio-two-column",
    format: "A4",
    supportedPaperSizes: ["a4", "letter"],
    supportedCustomizations: [
      "font",
      "font_size",
      "heading_scale",
      "line_height",
      "margin_mm",
      "section_gap",
      "entry_gap",
      "paragraph_gap",
      "accent_color",
    ],
    columns: 2,
    category: "Portfolio Two-Column",
    atsTier: "two-column",
    atsCompatibilityNote:
      "Uses logical DOM reading order, Space Grotesk real selectable typography, standard section headings, and extractable hyperlinks.",
    limitations:
      "Uses the canonical two-column portfolio layout (63/37 split) while preserving full Left -> Right text selection and print pagination.",
    recommendedFor:
      "Engineering, product, design, student, and professional roles across all experience levels",
    defaultTypeface: "default",
    defaultAccent: "#7f13ec",
    defaultConfig: {
      spacingMode: "auto",
      paperSize: "a4",
      font: "default",
      accentColor: "#7f13ec",
    },
    description:
      "Original Portfolio System two-column A4 resume with uppercase slate nameplate, underlined section rules, purple skill labels, and optional QR code.",
    implemented: true,
  },
] as const;

const ACTIVE_SET = new Set<string>(ACTIVE_TEMPLATE_IDS);

/**
 * Returns only templates ready for user selection (`availability === "available"`
 * and `implemented === true`). Never returns placeholders or unfinished layouts.
 */
export function getAvailableTemplates(): readonly ResumeTemplateSpec[] {
  return TEMPLATE_REGISTRY.filter(
    (spec) => spec.implemented && spec.availability === "available"
  );
}

/**
 * Checks whether switching to `targetId` requires resetting any incompatible
 * formatting preferences (paper size or customization keys) so UI can warn
 * before dropping incompatible values without silently mutating user data.
 */
export function checkTemplateCompatibility(
  targetId: ActiveResumeTemplateId,
  layout: ResumeLayout
): { compatible: boolean; incompatibleFields: string[] } {
  const spec = findTemplateSpec(targetId);
  const incompatibleFields: string[] = [];
  const paper = layout.paper_size ?? "a4";
  if (!spec.supportedPaperSizes.includes(paper)) {
    incompatibleFields.push(`Paper size (${paper.toUpperCase()})`);
  }
  return {
    compatible: incompatibleFields.length === 0,
    incompatibleFields,
  };
}

/**
 * Safely maps any active or legacy saved database template ID
 * (`portfolio-v1`, `classic-ats`, `modern-professional`, etc.) to `"classic"`.
 */
export function resolveActiveTemplateId(
  raw: string | null | undefined
): ActiveResumeTemplateId {
  if (raw && ACTIVE_SET.has(raw)) {
    return raw as ActiveResumeTemplateId;
  }
  return DEFAULT_TEMPLATE_ID;
}

export function findTemplateSpec(
  raw?: ResumeTemplateId | string | null
): ResumeTemplateSpec {
  const resolved = resolveActiveTemplateId(raw);
  return (
    TEMPLATE_REGISTRY.find((spec) => spec.id === resolved) ?? TEMPLATE_REGISTRY[0]
  );
}
