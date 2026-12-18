import { TailorWorkspace } from "@/components/resume/TailorWorkspace";
import { DEFAULT_RESUME_TEMPLATE_ID } from "@/components/templates/registry";
import { resolveValidTemplateId } from "@/lib/auth/return-path";

export default async function TailorPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string }>;
}) {
  const params = await searchParams;
  const initialTemplate =
    resolveValidTemplateId(params.template) ?? DEFAULT_RESUME_TEMPLATE_ID;
  return <TailorWorkspace initialTemplate={initialTemplate} />;
}
