"use client";

import { useEffect, useRef } from "react";
import { ClassicAtsTemplate } from "@/components/templates/ClassicAtsTemplate";
import { PortfolioV1Template } from "@/components/templates/PortfolioV1Template";
import type {
  ResumeTemplateId,
  SpacingMode,
  TailoredResumeContent,
} from "@/types/resume";

// 297mm at 96 CSS DPI ≈ 1122.52px; allow 6px subpixel tolerance
const A4_MAX_HEIGHT_PX = 1128;

export interface OverflowReport {
  overflows: boolean;
  heightMm: number;
  isA4Width: boolean;
}

interface ResumeRendererProps {
  templateId: ResumeTemplateId;
  spacingMode: SpacingMode;
  content: TailoredResumeContent;
  onOverflowChange?: (report: OverflowReport) => void;
}

export function ResumeRenderer({
  templateId,
  spacingMode,
  content,
  onOverflowChange,
}: ResumeRendererProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!onOverflowChange) return;
    const container = wrapperRef.current?.querySelector(".resume-container");
    if (!(container instanceof HTMLElement)) return;

    const measure = () => {
      const isA4Width = container.clientWidth >= 700;
      const heightPx = container.scrollHeight;
      const heightMm = Math.round((heightPx * 25.4) / 96);
      onOverflowChange({
        overflows: isA4Width && heightPx > A4_MAX_HEIGHT_PX,
        heightMm,
        isA4Width,
      });
    };

    const observer = new ResizeObserver(measure);
    observer.observe(container);
    const rafId = window.requestAnimationFrame(measure);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, [onOverflowChange, templateId, spacingMode, content]);

  return (
    <div ref={wrapperRef} className="w-full overflow-x-auto print:overflow-visible">
      {templateId === "classic-ats" ? (
        <ClassicAtsTemplate content={content} spacingMode={spacingMode} />
      ) : (
        <PortfolioV1Template content={content} spacingMode={spacingMode} />
      )}
    </div>
  );
}
