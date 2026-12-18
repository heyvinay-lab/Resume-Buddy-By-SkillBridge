import {
  extractLinks,
  extractText,
  extractTextItems,
  getDocumentProxy,
  inspectPages,
} from "unpdf";
import {
  MAX_PDF_BYTES,
  PdfValidationError,
  hasPdfMagicBytes,
} from "@/lib/pdf/extract-text";
import { safeResumeUrl } from "@/lib/resume/links";
import type { PaperSize } from "@/types/resume";

const PT_TO_MM = 25.4 / 72;
const DATE_FRAGMENT_RE =
  /^(?:\d{4}(?:\s*[–-]\s*(?:\d{4}|present))?|(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}(?:\s*[–-]\s*(?:(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{4}|present))?)$/i;

export interface PdfPageSummary {
  pageNumber: number;
  widthMm: number;
  heightMm: number;
  matchedPaper: PaperSize | "other";
  visibleTextLength: number;
  invisibleTextLength: number;
  imageCount: number;
  imageCoverage: number;
  text: string;
}

export interface PdfInspectionResult {
  totalPages: number;
  pages: PdfPageSummary[];
  streamText: string;
  annotationUrls: string[];
  totalVisibleChars: number;
  totalInvisibleChars: number;
  maxImageCoverage: number;
  hasParallelColumns: boolean;
  replacementCharCount: number;
  duplicateLines: string[];
}

function classifyPagePaper(widthMm: number, heightMm: number): PaperSize | "other" {
  if (Math.abs(widthMm - 210) <= 4 && Math.abs(heightMm - 297) <= 4) {
    return "a4";
  }
  if (Math.abs(widthMm - 215.9) <= 4 && Math.abs(heightMm - 279.4) <= 4) {
    return "letter";
  }
  return "other";
}

function detectDuplicateLines(text: string): string[] {
  const counts = new Map<string, number>();
  for (const raw of text.split(/\r?\n/)) {
    const clean = raw.normalize("NFKC").replace(/\s+/g, " ").trim();
    if (clean.length < 44) continue;
    counts.set(clean, (counts.get(clean) ?? 0) + 1);
  }
  return [...counts.entries()]
    .filter(([, count]) => count >= 2)
    .map(([line]) => line)
    .slice(0, 10);
}

/**
 * Independently parses a binary PDF using PDF.js (`unpdf`) in memory without external
 * requests, capturing selectable text, invisible text layers, page dimensions,
 * clickable link annotations, and multi-column coordinate overlap.
 */
export async function inspectPdfBuffer(
  bytes: Uint8Array
): Promise<PdfInspectionResult> {
  if (!bytes || bytes.byteLength === 0) {
    throw new PdfValidationError("PDF buffer is empty.", 400);
  }
  if (bytes.byteLength > MAX_PDF_BYTES) {
    throw new PdfValidationError("PDF file exceeds the 4 MiB upload limit.", 413);
  }
  if (!hasPdfMagicBytes(bytes)) {
    throw new PdfValidationError(
      "File does not appear to be a valid PDF document.",
      415
    );
  }

  // Pass a fresh copy because PDF.js/unpdf may transfer or detach the underlying buffer.
  const proxy = await getDocumentProxy(new Uint8Array(bytes));
  try {
    const [pageInspections, linkReport, extractedPages, extractedItems] =
      await Promise.all([
        inspectPages(proxy),
        extractLinks(proxy),
        extractText(proxy, { mergePages: false }),
        extractTextItems(proxy),
      ]);

    const pages: PdfPageSummary[] = [];
    const annotationUrlSet = new Set<string>();
    let hasParallelColumns = false;

    for (const url of linkReport.links.flat()) {
      const safe = safeResumeUrl(url);
      if (safe) annotationUrlSet.add(safe);
    }

    for (let i = 0; i < proxy.numPages; i += 1) {
      const pageNumber = i + 1;
      const page = await proxy.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const widthMm = Math.round(viewport.width * PT_TO_MM * 10) / 10;
      const heightMm = Math.round(viewport.height * PT_TO_MM * 10) / 10;

      // Also scan page link annotations for mailto: or URI actions missed by helper.
      try {
        const annots = await page.getAnnotations();
        for (const annot of annots) {
          const candidate =
            typeof annot?.url === "string" ? annot.url : undefined;
          const safe = safeResumeUrl(candidate);
          if (safe) annotationUrlSet.add(safe);
        }
      } catch {
        // Best-effort annotation extraction.
      }

      const inspectMeta = pageInspections.pages[i];
      const pageText = (extractedPages.text[i] ?? "").normalize("NFKC");
      const invisibleLen = inspectMeta?.invisibleTextLength ?? 0;
      const totalLen = inspectMeta?.textLength ?? pageText.replace(/\s+/g, "").length;
      const visibleLen = Math.max(0, totalLen - invisibleLen);

      pages.push({
        pageNumber,
        widthMm,
        heightMm,
        matchedPaper: classifyPagePaper(widthMm, heightMm),
        visibleTextLength: visibleLen,
        invisibleTextLength: invisibleLen,
        imageCount: inspectMeta?.imageCount ?? 0,
        imageCoverage: inspectMeta?.imageCoverage ?? 0,
        text: pageText,
      });

      const items = extractedItems.items[i] ?? [];
      const bandSides = new Map<
        number,
        { left: boolean; rightNonDate: boolean }
      >();
      for (const item of items) {
        const trimmed = item.str.trim();
        if (!trimmed) continue;
        // Skip header zone (top 18%) and footer zone (bottom 6%)
        if (item.y > viewport.height * 0.82 || item.y < viewport.height * 0.06) {
          continue;
        }
        const band = Math.round(item.y / 6);
        const entry = bandSides.get(band) ?? { left: false, rightNonDate: false };
        if (item.x < viewport.width * 0.45) {
          entry.left = true;
        } else if (
          item.x > viewport.width * 0.56 &&
          item.x < viewport.width * 0.85 &&
          trimmed.length > 2 &&
          !DATE_FRAGMENT_RE.test(trimmed)
        ) {
          entry.rightNonDate = true;
        }
        bandSides.set(band, entry);
      }

      const sharedBands = [...bandSides.values()].filter(
        (b) => b.left && b.rightNonDate
      ).length;
      if (sharedBands >= 4) {
        hasParallelColumns = true;
      }

      page.cleanup();
    }

    const streamText = pages.map((p) => p.text).join("\n\n");
    const totalVisibleChars = pages.reduce(
      (sum, page) => sum + page.visibleTextLength,
      0
    );
    const totalInvisibleChars = pages.reduce(
      (sum, page) => sum + page.invisibleTextLength,
      0
    );
    const maxImageCoverage = pages.reduce(
      (max, page) => Math.max(max, page.imageCoverage),
      0
    );
    const replacementCharCount = (streamText.match(/\uFFFD/g) ?? []).length;

    return {
      totalPages: proxy.numPages,
      pages,
      streamText,
      annotationUrls: [...annotationUrlSet],
      totalVisibleChars,
      totalInvisibleChars,
      maxImageCoverage,
      hasParallelColumns,
      replacementCharCount,
      duplicateLines: detectDuplicateLines(streamText),
    };
  } finally {
    await proxy.cleanup().catch(() => {});
    await proxy.loadingTask?.destroy().catch(() => {});
  }
}
