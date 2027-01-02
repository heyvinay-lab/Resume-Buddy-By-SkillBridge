import { StartWorkspace } from "@/components/resume/StartWorkspace";
import { resolveValidTemplateId } from "@/lib/auth/return-path";
import type { PaperSize, ResumeLayout, SpacingMode } from "@/types/resume";

export const metadata = { title: "Create a resume" };

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{
    mode?: string;
    template?: string;
    spacing?: string;
    paper?: string;
    font?: string;
  }>;
}) {
  const params = await searchParams;
  const mode =
    params.mode === "blank" || params.mode === "import" || params.mode === "tailor"
      ? params.mode
      : undefined;
  const templateId = resolveValidTemplateId(params.template) ?? undefined;
  const spacingMode: SpacingMode | undefined =
    params.spacing === "auto" || params.spacing === "compact" || params.spacing === "standard"
      ? params.spacing
      : undefined;
  const paperSize: PaperSize | undefined =
    params.paper === "a4" || params.paper === "letter" ? params.paper : undefined;
  const font: ResumeLayout["font"] | undefined =
    params.font === "default" || params.font === "serif" || params.font === "mono"
      ? params.font
      : undefined;

  return (
    <StartWorkspace
      mode={mode}
      templateId={templateId}
      spacingMode={spacingMode}
      paperSize={paperSize}
      font={font}
    />
  );
}
