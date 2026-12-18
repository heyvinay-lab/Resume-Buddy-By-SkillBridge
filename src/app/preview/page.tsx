import type { Metadata } from "next";
import { TemplatePreview } from "@/components/resume/TemplatePreview";
import { RESUME_TEMPLATE_IDS, type ResumeTemplateId } from "@/types/resume";

export const metadata: Metadata = {
  title: "Resume Templates",
  description: "Compare Resume Buddy templates and preview A4 resume layouts with sample content.",
  alternates: { canonical: "/preview" },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ template?: string }> }) {
  const { template } = await searchParams;
  const selected = RESUME_TEMPLATE_IDS.find((id) => id === template) as ResumeTemplateId | undefined;
  return <TemplatePreview initialTemplate={selected ?? "portfolio-v1"} />;
}
