"use client";

import { useState } from "react";
import { Loader2, Printer } from "lucide-react";
import { buildPdfExportFilename } from "@/lib/resume/export-pdf";
import type { TailoredResumeContent } from "@/types/resume";

export function PrintResumeButton({
  candidateName,
}: {
  candidateName?: string | null;
}) {
  const [preparing, setPreparing] = useState(false);

  const handlePrint = async () => {
    if (preparing || typeof window === "undefined") return;
    setPreparing(true);
    const prevTitle = document.title;
    try {
      const minimalContent = {
        contact: { full_name: candidateName ?? "" },
      } as TailoredResumeContent;
      document.title = buildPdfExportFilename(minimalContent);
      if (document.fonts?.ready) {
        await document.fonts.ready.catch(() => undefined);
      }
      await new Promise<void>((resolve) =>
        window.requestAnimationFrame(() =>
          window.requestAnimationFrame(() => resolve())
        )
      );
      window.print();
    } finally {
      window.setTimeout(() => {
        document.title = prevTitle;
      }, 1500);
      setPreparing(false);
    }
  };

  return (
    <button
      className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full bg-primary px-3.5 py-1.5 text-xs font-semibold text-primary-ink shadow-xs transition-colors duration-150 hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 disabled:cursor-wait disabled:opacity-75 print:hidden"
      type="button"
      disabled={preparing}
      onClick={() => void handlePrint()}
    >
      {preparing ? (
        <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin" aria-hidden="true" />
      ) : (
        <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      )}
      <span>{preparing ? "Preparing PDF…" : "Print / Save as PDF"}</span>
    </button>
  );
}
