import { StartWorkspace } from "@/components/resume/StartWorkspace";
import { resolveValidTemplateId } from "@/lib/auth/return-path";

export const metadata = { title: "Create a resume" };

export default async function CreatePage({
  searchParams,
}: {
  searchParams: Promise<{ mode?: string; template?: string }>;
}) {
  const params = await searchParams;
  const mode =
    params.mode === "blank" || params.mode === "import" || params.mode === "tailor"
      ? params.mode
      : undefined;
  const templateId = resolveValidTemplateId(params.template) ?? undefined;
  return <StartWorkspace mode={mode} templateId={templateId} />;
}
