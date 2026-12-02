"use client";

import { useEffect, useRef, useState } from "react";
import { ClassicAtsTemplate } from "@/components/templates/ClassicAtsTemplate";
import { PortfolioV1Template } from "@/components/templates/PortfolioV1Template";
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
 * an overflow-clipped `aspect-[210/297]` container using ResizeObserver.
 */
export function ResumeThumbnail({
  templateId,
  spacingMode,
  content,
  className = "",
  paperClassName = "",
}: ResumeThumbnailProps) {
  const frameRef = useRef<HTMLDivElement>(null);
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

  return (
    <div
      ref={frameRef}
      className={`relative aspect-[210/297] w-full overflow-hidden rounded-lg border border-border/80 bg-white shadow-sm ${className}`}
    >
      <div
        style={{
          width: `${A4_RENDER_WIDTH_PX}px`,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
        className={`pointer-events-none select-none ${paperClassName}`}
      >
        {templateId === "classic-ats" ? (
          <ClassicAtsTemplate content={content} spacingMode={spacingMode} />
        ) : (
          <PortfolioV1Template content={content} spacingMode={spacingMode} />
        )}
      </div>
    </div>
  );
}
