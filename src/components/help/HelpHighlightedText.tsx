"use client";

import { useMemo } from "react";
import { splitHighlightSegments } from "@/components/help/help-search";

export function HelpHighlightedText({
  text,
  terms,
}: {
  text: string;
  terms: readonly string[];
}) {
  const segments = useMemo(
    () => splitHighlightSegments(text, terms),
    [text, terms]
  );

  if (terms.length === 0 || segments.length === 0) {
    return <>{text}</>;
  }

  return (
    <>
      {segments.map((segment, index) =>
        segment.matched ? (
          <mark
            key={`${index}-${segment.text}`}
            className="rounded-sm bg-accent-soft px-1 text-accent transition-colors duration-[120ms] dark:bg-emerald-500/20 dark:text-emerald-200"
          >
            {segment.text}
          </mark>
        ) : (
          <span key={`${index}-${segment.text}`}>{segment.text}</span>
        )
      )}
    </>
  );
}
