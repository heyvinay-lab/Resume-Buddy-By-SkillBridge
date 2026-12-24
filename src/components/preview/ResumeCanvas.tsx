"use client";

import { PreviewOverflowAlert } from "@/components/preview/PreviewStatusFeedback";
import {
  ResumeRenderer,
  type OverflowReport,
} from "@/components/templates/ResumeRenderer";
import type { FitMetricsReport } from "@/lib/resume/auto-fit";
import type {
  ResumeTemplateId,
  SpacingMode,
  TailoredResumeContent,
} from "@/types/resume";

interface ResumeCanvasProps {
  templateId: ResumeTemplateId;
  spacingMode: SpacingMode;
  content: TailoredResumeContent;
  grayscale: boolean;
  zoomScale: number | null;
  onFitScaleChange: (scale: number) => void;
  onOverflowChange: (report: OverflowReport) => void;
  onOptimizingChange: (optimizing: boolean) => void;
  metrics?: FitMetricsReport | null;
  measureFailed: boolean;
  exportError?: string | null;
  onSwitchCompact: () => void;
  onResetLayout: () => void;
}

export function ResumeCanvas({
  templateId,
  spacingMode,
  content,
  grayscale,
  zoomScale,
  onFitScaleChange,
  onOverflowChange,
  onOptimizingChange,
  metrics,
  measureFailed,
  exportError,
  onSwitchCompact,
  onResetLayout,
}: ResumeCanvasProps) {
  return (
    <div
      className={`rb-preview-canvas w-full overflow-x-auto pb-14 pt-4 print:overflow-visible print:p-0 ${
        grayscale ? "resume-preview-grayscale" : ""
      }`}
    >
      <div className="mx-auto flex w-full max-w-[1680px] flex-col items-center px-3 sm:px-6 xl:px-8 print:max-w-none print:px-0">
        <PreviewOverflowAlert
          spacingMode={spacingMode}
          metrics={metrics}
          measureFailed={measureFailed}
          exportError={exportError}
          onSwitchCompact={onSwitchCompact}
          onResetLayout={onResetLayout}
        />

        <div className="w-full [&_.resume-page-sheet]:border [&_.resume-page-sheet]:border-[#E5E7EB]/80 [&_.resume-page-sheet]:shadow-[0_14px_38px_-14px_rgba(15,23,42,0.14)] dark:[&_.resume-page-sheet]:border-white/[0.08] dark:[&_.resume-page-sheet]:shadow-[0_24px_56px_-12px_rgba(0,0,0,0.85)] print:[&_.resume-page-sheet]:border-none print:[&_.resume-page-sheet]:shadow-none">
          <ResumeRenderer
            templateId={templateId}
            spacingMode={spacingMode}
            content={content}
            zoomScale={zoomScale}
            onFitScaleChange={onFitScaleChange}
            onOverflowChange={onOverflowChange}
            onOptimizingChange={onOptimizingChange}
            syncPrintPageRule
            enablePrintRoot
          />
        </div>
      </div>
    </div>
  );
}
