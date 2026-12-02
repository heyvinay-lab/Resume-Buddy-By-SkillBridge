"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ClassicAtsTemplate } from "@/components/templates/ClassicAtsTemplate";
import { PortfolioV1Template } from "@/components/templates/PortfolioV1Template";
import { clearAutoFitVars, solveAndApplyAutoFit } from "@/lib/resume/auto-fit";
import type {
  ResumeTemplateId,
  SpacingMode,
  TailoredResumeContent,
} from "@/types/resume";

// 210mm A4 width at 96 CSS DPI ≈ 793.7px
const A4_RENDER_WIDTH_PX = 794;

interface ResumeThumbnailProps {
  templateId: ResumeTemplateId;
  spacingMode: SpacingMode;
  content: TailoredResumeContent;
  className?: string;
  paperClassName?: string;
}

/**
 * Renders a pixel-accurate CSS-scaled miniature of the real A4 template inside
 * an overflow-clipped `aspect-[210/297]` frame using ResizeObserver.
 * Links inside thumbnails render as non-interactive spans so parent cards
 * never nest `<a>` elements.
 */
export function ResumeThumbnail({
  templateId,
  spacingMode,
  content,
  className = "",
  paperClassName = "",
}: ResumeThumbnailProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0.28);

  useEffect(() => {
    const node = frameRef.current;
    if (!node) return;

    const updateScale = () => {
      const width = node.clientWidth;
      if (width > 0) {
        setScale(width / A4_RENDER_WIDTH_PX);
      }
    };

    const observer = new ResizeObserver(updateScale);
    observer.observe(node);
    const rafId = window.requestAnimationFrame(updateScale);

    return () => {
      observer.disconnect();
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  useLayoutEffect(() => {
    const container = paperRef.current?.querySelector(".resume-container");
    if (!(container instanceof HTMLElement)) return;

    if (spacingMode === "auto") {
      solveAndApplyAutoFit(container);
    } else {
      clearAutoFitVars(container);
    }
  }, [templateId, spacingMode, content]);

  return (
    <div
      ref={frameRef}
      className={`relative aspect-[210/297] w-full overflow-hidden rounded-lg border border-border/80 bg-white shadow-sm dark:border-white/10 dark:bg-white dark:shadow-[0_14px_40px_-10px_rgba(0,0,0,0.75)] ${className}`}
    >
      <div
        ref={paperRef}
        style={{
          width: `${A4_RENDER_WIDTH_PX}px`,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
        className={`pointer-events-none select-none ${paperClassName}`}
      >
        {templateId === "classic-ats" ? (
          <ClassicAtsTemplate
            content={content}
            spacingMode={spacingMode}
            interactiveLinks={false}
          />
        ) : (
          <PortfolioV1Template
            content={content}
            spacingMode={spacingMode}
            interactiveLinks={false}
          />
        )}
      </div>
    </div>
  );
}
