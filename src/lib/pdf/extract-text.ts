import { extractText, getDocumentProxy } from "unpdf";

export const MAX_PDF_BYTES = 4 * 1024 * 1024;
export const MIN_PDF_TEXT_CHARS = 80;
export const MAX_EXTRACTED_TEXT_CHARS = 40_000;

export class ResumeValidationError extends Error {
  readonly status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "ResumeValidationError";
    this.status = status;
  }
}

export class PdfValidationError extends ResumeValidationError {
  constructor(message: string, status = 400) {
    super(message, status);
    this.name = "PdfValidationError";
  }
}

const ALLOWED_PDF_MIME_TYPES = new Set([
  "",
  "application/pdf",
  "application/x-pdf",
]);

/**
 * Checks whether the byte slice begins with `%PDF-` (allowing optional leading
 * whitespace/BOM as tolerated by common PDF producers).
 */
export function hasPdfMagicBytes(bytes: Uint8Array): boolean {
  const headerSlice = Buffer.from(bytes.subarray(0, 32))
    .toString("latin1")
    .replace(/^\uFEFF/, "")
    .trimStart();
  return headerSlice.startsWith("%PDF-");
}

export function validatePdfUpload(
  meta: { name: string; type: string; size: number },
  bytes: Uint8Array
): void {
  const normalizedType = meta.type.trim().toLowerCase();
  const normalizedName = meta.name.trim().toLowerCase();

  if (normalizedType.startsWith("image/")) {
    throw new PdfValidationError(
      "Image uploads and OCR are not supported. Please upload a text-selectable .pdf or .docx file, or paste your resume text.",
      415
    );
  }

  if (!ALLOWED_PDF_MIME_TYPES.has(normalizedType)) {
    throw new PdfValidationError(
      "Unsupported file type. Only text-selectable .pdf files are accepted here.",
      415
    );
  }

  if (normalizedName && !normalizedName.endsWith(".pdf")) {
    throw new PdfValidationError(
      "Invalid file extension. Please upload a .pdf file.",
      415
    );
  }

  if (meta.size <= 0 || bytes.byteLength <= 0) {
    throw new PdfValidationError("Uploaded PDF file is empty.", 400);
  }

  if (meta.size > MAX_PDF_BYTES || bytes.byteLength > MAX_PDF_BYTES) {
    throw new PdfValidationError(
      "PDF file exceeds the 4 MiB upload limit.",
      413
    );
  }

  if (!hasPdfMagicBytes(bytes)) {
    throw new PdfValidationError(
      "Invalid PDF signature. File header must start with %PDF-.",
      400
    );
  }
}

export function normalizeExtractedText(rawText: string): {
  text: string;
  nonWhitespaceChars: number;
} {
  const normalized = rawText
    .replace(/\r\n/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  const nonWhitespaceChars = normalized.replace(/\s+/g, "").length;
  return {
    text: normalized,
    nonWhitespaceChars,
  };
}

export function assertSufficientPdfText(rawText: string): {
  text: string;
  nonWhitespaceChars: number;
} {
  const { text, nonWhitespaceChars } = normalizeExtractedText(rawText);

  if (text.length > MAX_EXTRACTED_TEXT_CHARS) {
    throw new PdfValidationError("PDF text exceeds 40,000 characters. Import a shorter document.", 413);
  }

  if (nonWhitespaceChars < MIN_PDF_TEXT_CHARS) {
    throw new PdfValidationError(
      `This PDF appears to be scanned or image-only (${nonWhitespaceChars} selectable characters found; minimum ${MIN_PDF_TEXT_CHARS} required). Please upload a text-selectable PDF, a .docx file, or paste your resume text.`,
      422
    );
  }

  return { text, nonWhitespaceChars };
}

/**
 * Extracts selectable plain text from a `.pdf` buffer without invoking OCR
 * or image rasterization.
 */
export async function extractTextFromPdfBuffer(bytes: Uint8Array): Promise<{
  text: string;
  totalPages: number;
  nonWhitespaceChars: number;
}> {
  let result: { totalPages: number; text: string };
  try {
    const document = await getDocumentProxy(bytes, { stopAtErrors: true });
    try {
      if (document.numPages > 20) throw new PdfValidationError("PDF exceeds the 20-page import limit.", 413);
      result = await extractText(document, { mergePages: true });
    } finally {
      await document.loadingTask.destroy();
    }
  } catch (error) {
    if (error instanceof PdfValidationError) throw error;
    throw new PdfValidationError(
      "Could not parse PDF text layer. Ensure the file is an unencrypted, text-selectable PDF.",
      422
    );
  }

  const checked = assertSufficientPdfText(result.text ?? "");
  return {
    text: checked.text,
    totalPages: result.totalPages,
    nonWhitespaceChars: checked.nonWhitespaceChars,
  };
}
