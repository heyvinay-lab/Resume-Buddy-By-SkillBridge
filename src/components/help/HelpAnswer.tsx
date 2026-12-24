"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Link2 } from "lucide-react";
import { HelpHighlightedText } from "@/components/help/HelpHighlightedText";
import type { HelpFaqItem } from "@/components/help/help-types";
import { rememberSettingsReturnPath } from "@/lib/auth/return-path";

export function HelpAnswer({
  item,
  isOpen,
  highlightTerms,
}: {
  item: HelpFaqItem;
  isOpen: boolean;
  highlightTerms: readonly string[];
}) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "manual">("idle");

  useEffect(() => {
    if (copyState === "idle") return;
    const timeoutId = window.setTimeout(() => setCopyState("idle"), 2500);
    return () => window.clearTimeout(timeoutId);
  }, [copyState]);

  const handleCopyQuestionLink = async () => {
    if (typeof window === "undefined") return;
    const targetUrl = `${window.location.origin}/help#${item.id}`;
    try {
      window.history.replaceState(window.history.state, "", `#${item.id}`);
    } catch {
      // Ignore history restrictions in embedded test contexts.
    }

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(targetUrl);
        setCopyState("copied");
        return;
      }
      setCopyState("manual");
    } catch {
      setCopyState("manual");
    }
  };

  const activeTerms = isOpen ? highlightTerms : [];

  return (
    <div className="space-y-3 border-t border-border/45 bg-canvas/20 px-5 py-4 text-sm leading-6 text-ink-muted sm:px-6 dark:border-white/[0.06] dark:bg-white/[0.015]">
      <p>
        <HelpHighlightedText text={item.answer} terms={activeTerms} />
      </p>

      {item.steps && item.steps.length > 0 ? (
        <ol className="list-decimal space-y-1.5 pl-5 text-[13px] leading-5 text-ink-muted">
          {item.steps.map((step) => (
            <li key={step}>
              <HelpHighlightedText text={step} terms={activeTerms} />
            </li>
          ))}
        </ol>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
        <div>
          {item.action ? (
            <Link
              href={item.action.href}
              tabIndex={isOpen ? undefined : -1}
              onClick={() => {
                if (typeof window !== "undefined") {
                  rememberSettingsReturnPath(
                    `${window.location.pathname}${window.location.search}`
                  );
                }
              }}
              className="group inline-flex min-h-9 items-center gap-1.5 rounded-md py-1 text-xs font-medium text-accent transition-colors duration-150 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 sm:min-h-8 sm:text-[13px] dark:text-emerald-300"
            >
              <span>{item.action.label}</span>
              <ArrowRight
                aria-hidden="true"
                className="h-3.5 w-3.5 shrink-0 transition-transform duration-150 group-hover:translate-x-0.5 motion-reduce:transform-none"
              />
            </Link>
          ) : null}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            tabIndex={isOpen ? undefined : -1}
            onClick={() => void handleCopyQuestionLink()}
            aria-label={`Copy link to ${item.question}`}
            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-medium text-ink-muted transition-colors duration-150 hover:bg-surface hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 active:scale-[0.98] sm:min-h-8 dark:hover:bg-white/[0.06]"
          >
            {copyState === "copied" ? (
              <>
                <Check
                  aria-hidden="true"
                  className="h-3.5 w-3.5 text-accent dark:text-emerald-300"
                />
                <span className="text-accent dark:text-emerald-300">
                  Link copied.
                </span>
              </>
            ) : (
              <>
                <Link2 aria-hidden="true" className="h-3.5 w-3.5" />
                <span>
                  {copyState === "manual" ? "Link in address bar" : "Copy link"}
                </span>
              </>
            )}
          </button>

          <span className="sr-only" role="status" aria-live="polite">
            {copyState === "copied"
              ? "Link copied."
              : copyState === "manual"
                ? "Clipboard unavailable. Link updated in browser address bar."
                : ""}
          </span>
        </div>
      </div>
    </div>
  );
}
