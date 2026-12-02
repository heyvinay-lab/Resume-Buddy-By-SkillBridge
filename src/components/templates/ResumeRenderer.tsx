"use client";

import { useLayoutEffect, useRef, useState } from "react";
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
}

interface DesktopScaleState {
  isDesktopA4: boolean;
  scale: number;
  stageWidth: number;
  sheetHeightPx: number;
}

export function ResumeRenderer({
  templateId,
  spacingMode,
  content,
  onOverflowChange,
}: ResumeRendererProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const [layout, setLayout] = useState<DesktopScaleState>({
    isDesktopA4: true,
    scale: 1,
    stageWidth: A4_RENDER_WIDTH_PX,
    sheetHeightPx: 1123,
  });

  useLayoutEffect(() => {
    const stage = stageRef.current;
    const paper = paperRef.current;
    const container = paper?.querySelector(".resume-container");
    if (!stage || !paper || !(container instanceof HTMLElement)) return;

    let rafId = 0;

    const recompute = () => {
      const stageWidth = stage.clientWidth;
      const isDesktopA4 = window.innerWidth >= 768;

      if (isDesktopA4) {
        paper.style.width = `${A4_RENDER_WIDTH_PX}px`;
      } else {
        paper.style.width = "";
      }

      const naturalHeightPx =
        spacingMode === "auto"
          ? solveAndApplyAutoFit(container)
          : (() => {
              clearAutoFitVars(container);
              return measureNaturalContainerHeight(container);
            })();

      const sheetHeightPx = container.offsetHeight;
      const nextScale =
        isDesktopA4 && stageWidth > 0 && stageWidth < A4_RENDER_WIDTH_PX
          ? stageWidth / A4_RENDER_WIDTH_PX
          : 1;

      if (onOverflowChange) {
        const isA4Width = container.clientWidth >= 700;
        const heightMm = Math.round((naturalHeightPx * 25.4) / 96);
        onOverflowChange({
          overflows: isA4Width && naturalHeightPx > A4_MAX_HEIGHT_PX,
          heightMm,
          isA4Width,
        });
      }

      setLayout((prev) => {
        if (
          prev.isDesktopA4 === isDesktopA4 &&
          Math.abs(prev.scale - nextScale) < 0.002 &&
          Math.abs(prev.stageWidth - stageWidth) < 1 &&
          Math.abs(prev.sheetHeightPx - sheetHeightPx) < 1
        ) {
          return prev;
        }
        return {
          isDesktopA4,
          scale: nextScale,
          stageWidth,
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
  }, [onOverflowChange, templateId, spacingMode, content]);

  const scaledHeight =
    layout.isDesktopA4 && layout.scale < 1
      ? Math.ceil(layout.sheetHeightPx * layout.scale)
      : undefined;

  const horizontalOffset =
    layout.isDesktopA4 && layout.scale < 1
      ? Math.max(0, (layout.stageWidth - A4_RENDER_WIDTH_PX * layout.scale) / 2)
      : undefined;

  return (
    <div ref={stageRef} className="w-full print:w-auto">
      <div
        style={scaledHeight ? { height: `${scaledHeight}px` } : undefined}
        className="w-full overflow-x-auto print:!h-auto print:overflow-visible"
      >
        <div
          ref={paperRef}
          style={
            layout.isDesktopA4
              ? {
                  width: `${A4_RENDER_WIDTH_PX}px`,
                  transform:
                    layout.scale < 1 ? `scale(${layout.scale})` : undefined,
                  transformOrigin: "top left",
                  marginLeft:
                    horizontalOffset !== undefined && layout.scale < 1
                      ? `${horizontalOffset}px`
                      : undefined,
                }
              : undefined
          }
          className="mx-auto print:!ml-0 print:!w-full print:!transform-none"
        >
          {templateId === "classic-ats" ? (
            <ClassicAtsTemplate content={content} spacingMode={spacingMode} />
          ) : (
            <PortfolioV1Template content={content} spacingMode={spacingMode} />
          )}
        </div>
      </div>
    </div>
  );
}
