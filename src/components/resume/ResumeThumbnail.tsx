"use client";

import { ResumeRenderer } from "@/components/templates/ResumeRenderer";
import type {
  ResumeTemplateId,
  SpacingMode,
  TailoredResumeContent,
} from "@/types/resume";

interface ResumeThumbnailProps {
  templateId: ResumeTemplateId;
  spacingMode: SpacingMode;
  content: TailoredResumeContent;
  className?: string;
  paperClassName?: string;
}

/**
 * Framed A4 thumbnail powered by the shared proportional A4 scaler (`ResumeRenderer`).
 * Non-interactive links ensure parent card clicks never create nested anchors.
 */
export function ResumeThumbnail({
  templateId,
  spacingMode,
  content,
  className = "",
  paperClassName = "",
}: ResumeThumbnailProps) {
  return (
    <div
      className={`relative w-full overflow-hidden rounded-lg border border-border/80 bg-white shadow-sm dark:border-white/10 dark:bg-white dark:shadow-[0_14px_40px_-10px_rgba(0,0,0,0.75)] ${className}`}
    >
      <div className={`pointer-events-none select-none ${paperClassName}`}>
        <ResumeRenderer
          templateId={templateId}
          spacingMode={spacingMode}
          content={content}
          interactiveLinks={false}
        />
      </div>
    </div>
  );
}
