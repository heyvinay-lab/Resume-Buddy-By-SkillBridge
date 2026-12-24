"use client";

import { SampleResumePage } from "@/components/preview/SampleResumePage";
import type { ResumeTemplateId } from "@/types/resume";

export function TemplatePreview({
  initialTemplate,
}: {
  initialTemplate: ResumeTemplateId;
}) {
  return <SampleResumePage initialTemplate={initialTemplate} />;
}
