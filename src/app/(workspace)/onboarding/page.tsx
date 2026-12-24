import { OnboardingStudio } from "@/components/onboarding/OnboardingStudio";
import { DEFAULT_RESUME_TEMPLATE_ID } from "@/components/templates/registry";
import { resolveValidTemplateId } from "@/lib/auth/return-path";

export const metadata = { title: "Welcome Studio" };

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string }>;
}) {
  const params = await searchParams;
  const templateId = resolveValidTemplateId(params.template) ?? DEFAULT_RESUME_TEMPLATE_ID;
  return <OnboardingStudio initialTemplate={templateId} />;
}
