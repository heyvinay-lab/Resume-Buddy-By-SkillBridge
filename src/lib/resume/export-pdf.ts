import type { ResumeKind, TailoredResumeContent } from "@/types/resume";

export type PdfExportStatus = "idle" | "preparing" | "ready" | "error";

function sanitizeSegment(raw: string): string {
  return raw
    .normalize("NFKC")
    .replace(/[<>:"/\\|?*\x00-\x1f]/g, " ")
    .replace(/\.{2,}/g, " ")
    .trim()
    .replace(/[^A-Za-z0-9\u00C0-\u024F\s_-]+/g, "")
    .replace(/[\s_-]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

/**
 * Generates a clean, filesystem-safe PDF document title/filename without extension
 * (e.g. `Vinay_Kumar_Resume` or `Vinay_Kumar_Backend_Developer_Resume`).
 */
export function buildPdfExportFilename(
  content: TailoredResumeContent,
  resumeTitle?: string | null,
  kind?: ResumeKind
): string {
  const nameRaw = content.contact?.full_name?.trim() || "";
  const safeName = sanitizeSegment(nameRaw);
  const rawTitle = (resumeTitle ?? "").trim();

  let roleSuffix = "";
  if (kind === "tailored" || rawTitle.includes("—") || rawTitle.includes(" - ")) {
    const cleanedTitle = rawTitle
      .replace(/^[^—-]+(?:—|-)\s*/i, "")
      .replace(/\bresume\b/gi, "")
      .replace(/\(copy\)/gi, "")
      .trim();
    const candidateSuffix = sanitizeSegment(cleanedTitle);
    if (
      candidateSuffix &&
      candidateSuffix.toLowerCase() !== "resume" &&
      candidateSuffix.toLowerCase() !== safeName.toLowerCase()
    ) {
      roleSuffix = candidateSuffix.slice(0, 36).replace(/_+$/, "");
    }
  }

  const parts = [safeName || "Resume", roleSuffix, "Resume"].filter(Boolean);
  const joined = parts.join("_").slice(0, 80).replace(/_+$/, "");
  return joined || "Resume_Buddy_Resume";
}

let exportInFlight = false;

/**
 * Waits for fonts, layout settlement, and image decoding, sets a sanitized
 * document title for the browser's Save as PDF filename, invokes native printing,
 * and restores the original title cleanly afterward.
 */
export async function triggerPrintPdfExport(opts: {
  content: TailoredResumeContent;
  resumeTitle?: string | null;
  kind?: ResumeKind;
  beforePrint?: () => Promise<void> | void;
  onStatusChange?: (status: PdfExportStatus, message?: string) => void;
}): Promise<boolean> {
  if (typeof window === "undefined" || exportInFlight) {
    return false;
  }

  exportInFlight = true;
  opts.onStatusChange?.("preparing", "Preparing PDF…");

  const prevTitle = document.title;
  const exportTitle = buildPdfExportFilename(
    opts.content,
    opts.resumeTitle,
    opts.kind
  );

  let restored = false;
  const restoreTitle = () => {
    if (restored) return;
    restored = true;
    document.title = prevTitle;
  };

  try {
    if (opts.beforePrint) {
      await opts.beforePrint();
    }

    if (document.fonts?.ready) {
      await document.fonts.ready.catch(() => undefined);
    }

    await new Promise<void>((resolve) => {
      window.requestAnimationFrame(() =>
        window.requestAnimationFrame(() => resolve())
      );
    });

    document.title = exportTitle;

    const handleAfterPrint = () => {
      window.removeEventListener("afterprint", handleAfterPrint);
      restoreTitle();
      opts.onStatusChange?.(
        "ready",
        `Choose Destination: "Save as PDF" for searchable ATS text (${exportTitle}.pdf) — avoid "Microsoft Print to PDF".`
      );
    };
    window.addEventListener("afterprint", handleAfterPrint, { once: true });

    window.print();

    window.setTimeout(() => {
      window.removeEventListener("afterprint", handleAfterPrint);
      restoreTitle();
    }, 1500);

    opts.onStatusChange?.(
      "ready",
      `Choose Destination: "Save as PDF" for searchable ATS text (${exportTitle}.pdf) — avoid "Microsoft Print to PDF".`
    );
    return true;
  } catch (err) {
    restoreTitle();
    opts.onStatusChange?.(
      "error",
      err instanceof Error ? err.message : "Couldn't prepare your PDF. Try again."
    );
    return false;
  } finally {
    exportInFlight = false;
  }
}
