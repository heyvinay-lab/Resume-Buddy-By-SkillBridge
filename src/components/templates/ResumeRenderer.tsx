"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { StructuredTemplate } from "@/components/templates/StructuredTemplate";
import { ClassicAtsTemplate } from "@/components/templates/ClassicAtsTemplate";
import { PortfolioV1Template } from "@/components/templates/PortfolioV1Template";
import {
  clearAutoFitVars,
  measureNaturalContainerHeight,
  solveAndApplyAutoFit,
} from "@/lib/resume/auto-fit";
import type {
  ResumeTemplateId,
  SpacingMode,
  TailoredResumeContent,
} from "@/types/resume";

// 210mm A4 width at 96 CSS DPI ≈ 793.7px; 297mm height ≈ 1122.52px (+6px tolerance)
const A4_RENDER_WIDTH_PX = 794;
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
  interactiveLinks?: boolean;
  className?: string;
}

interface ScaleLayoutState {
  scale: number;
  sheetHeightPx: number;
}

/**
 * Shared proportional A4 zoom-to-fit renderer used across Studio, Preview,
 * Onboarding, and Dashboard cards. Internally renders a locked 794px A4
 * sheet and proportionally scales it with `transform-origin: top left`
 * whenever the host container is narrower than 794px.
 */
export function ResumeRenderer({
  templateId,
  spacingMode,
  content,
  onOverflowChange,
  interactiveLinks = true,
  className = "",
}: ResumeRendererProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const [legacyOverflow, setLegacyOverflow] = useState(false);
  const legacy = !content.layout && !content.volunteer?.length && !content.publications?.length &&
    !content.custom_sections?.length && !content.contact.social_links?.length &&
    (templateId === "portfolio-v1" || templateId === "classic-ats") && !legacyOverflow;
  const [layout, setLayout] = useState<ScaleLayoutState>({
    scale: 1,
    sheetHeightPx: 1123,
  });

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const paper = paperRef.current;
    const container = paper?.querySelector(".resume-container");
    if (!stage || !paper || !(container instanceof HTMLElement)) return;

    let rafId = 0;

    const recompute = () => {
      const containerWidth = stage.clientWidth;
      if (containerWidth <= 0) return;

      const naturalHeightPx =
        spacingMode === "auto" && legacy
          ? solveAndApplyAutoFit(container)
          : (() => {
              clearAutoFitVars(container);
              return measureNaturalContainerHeight(container);
            })();

      if (legacy && naturalHeightPx > A4_MAX_HEIGHT_PX) setLegacyOverflow(true);

      const sheetHeightPx = container.offsetHeight;
      const nextScale =
        containerWidth < A4_RENDER_WIDTH_PX
          ? containerWidth / A4_RENDER_WIDTH_PX
          : 1;

      if (onOverflowChange) {
        const heightMm = Math.round((naturalHeightPx * 25.4) / 96);
        onOverflowChange({
          overflows: naturalHeightPx > A4_MAX_HEIGHT_PX,
          heightMm,
          isA4Width: true,
        });
      }

      setLayout((prev) => {
        if (
          Math.abs(prev.scale - nextScale) < 0.002 &&
          Math.abs(prev.sheetHeightPx - sheetHeightPx) < 1
        ) {
          return prev;
        }
        return {
          scale: nextScale,
          sheetHeightPx,
        };
      });
    };

    recompute();

    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(recompute);
    });
    observer.observe(stage);
    window.addEventListener("resize", recompute);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener("resize", recompute);
    };
  }, [onOverflowChange, templateId, spacingMode, content, legacy]);

  const scaledHeight =
    layout.scale < 1
      ? Math.ceil(layout.sheetHeightPx * layout.scale)
      : undefined;

  return (
    <div ref={stageRef} className={`w-full print:w-auto ${className}`}>
      <div
        style={scaledHeight ? { height: `${scaledHeight}px` } : undefined}
        className="resume-viewport relative w-full overflow-hidden print:!static print:!h-auto print:overflow-visible"
      >
        <div
          ref={paperRef}
          style={{
            width: `${A4_RENDER_WIDTH_PX}px`,
            transform:
              layout.scale < 1
                ? `scale3d(${layout.scale}, ${layout.scale}, 1)`
                : undefined,
            transformOrigin: "top left",
            backfaceVisibility: layout.scale < 1 ? "hidden" : undefined,
          }}
          className={
            layout.scale < 1
              ? "resume-paper-layer absolute top-0 left-0 isolate will-change-transform print:!static print:!mx-auto print:!w-[210mm] print:!transform-none"
              : "resume-paper-layer mx-auto print:!mx-auto print:!w-[210mm] print:!transform-none"
          }
        >
          {!legacy ? (
            <StructuredTemplate content={content} templateId={templateId} spacingMode={spacingMode} interactiveLinks={interactiveLinks} />
          ) : templateId === "classic-ats" ? (
            <ClassicAtsTemplate
              content={content}
              spacingMode={spacingMode}
              interactiveLinks={interactiveLinks}
            />
          ) : (
            <PortfolioV1Template
              content={content}
              spacingMode={spacingMode}
              interactiveLinks={interactiveLinks}
            />
          )}
        </div>
      </div>
    </div>
  );
}
