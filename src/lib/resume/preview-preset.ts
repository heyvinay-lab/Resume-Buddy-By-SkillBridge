import { ResumeLayoutSchema } from "@/lib/ai/schemas";
import type {
  PaperSize,
  ResumeLayout,
  ResumeTemplateId,
  SpacingMode,
} from "@/types/resume";

export const PREVIEW_LAYOUT_PRESET_KEY = "rb-preview-layout-preset";

export interface PreviewTemplateSelection {
  templateId: ResumeTemplateId;
  spacingMode: SpacingMode;
  paperSize: PaperSize;
  font?: ResumeLayout["font"];
  layout?: Partial<ResumeLayout>;
}

export function buildCreateFromPreviewHref(selection: PreviewTemplateSelection): string {
  const params = new URLSearchParams();
  params.set("mode", "blank");
  params.set("template", selection.templateId);
  if (selection.spacingMode !== "auto") {
    params.set(
      "spacing",
      selection.spacingMode === "relaxed" ? "standard" : selection.spacingMode
    );
  }
  if (selection.paperSize !== "a4") {
    params.set("paper", selection.paperSize);
  }
  if (selection.font && selection.font !== "default") {
    params.set("font", selection.font);
  }
  return `/create?${params.toString()}`;
}

export function savePreviewLayoutPreset(
  spacingMode: SpacingMode,
  layout: ResumeLayout
): void {
  if (typeof window === "undefined") return;
  try {
    const safeLayout = ResumeLayoutSchema.partial().safeParse({
      font: layout.font,
      font_size: layout.font_size,
      accent_color: layout.accent_color,
      margin_mm: layout.margin_mm,
      section_gap: layout.section_gap,
      line_height: layout.line_height,
      entry_gap: layout.entry_gap,
      paragraph_gap: layout.paragraph_gap,
      heading_scale: layout.heading_scale,
      paper_size: layout.paper_size,
    });
    if (!safeLayout.success) return;
    window.sessionStorage.setItem(
      PREVIEW_LAYOUT_PRESET_KEY,
      JSON.stringify({
        spacingMode,
        layout: safeLayout.data,
      })
    );
  } catch {
    // Ignore storage unavailability (private browsing, SSR)
  }
}

export function readPreviewLayoutPreset(): {
  spacingMode?: SpacingMode;
  layout?: Partial<ResumeLayout>;
} | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.sessionStorage.getItem(PREVIEW_LAYOUT_PRESET_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      spacingMode?: unknown;
      layout?: unknown;
    };
    const safeLayout = parsed.layout
      ? ResumeLayoutSchema.partial().safeParse(parsed.layout)
      : null;
    const spacingMode =
      parsed.spacingMode === "auto" ||
      parsed.spacingMode === "compact" ||
      parsed.spacingMode === "standard"
        ? parsed.spacingMode
        : undefined;
    return {
      spacingMode,
      layout: safeLayout?.success ? safeLayout.data : undefined,
    };
  } catch {
    return null;
  }
}
