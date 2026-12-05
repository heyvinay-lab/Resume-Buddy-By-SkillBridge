import { OnboardingStudio } from "@/components/onboarding/OnboardingStudio";
import { resolveValidTemplateId } from "@/lib/auth/return-path";

export const metadata = { title: "Welcome Studio" };

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ template?: string }>;
}) {
  const params = await searchParams;
  const templateId = resolveValidTemplateId(params.template) ?? "portfolio-v1";
  return <OnboardingStudio initialTemplate={templateId} />;
}
