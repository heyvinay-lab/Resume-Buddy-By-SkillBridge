import mammoth from "mammoth";
import { validateDocxArchive } from "@/lib/resume/docx-archive";
import {
  extractTextFromPdfBuffer,
  MAX_EXTRACTED_TEXT_CHARS,
  MAX_PDF_BYTES,
  MIN_PDF_TEXT_CHARS,
  normalizeExtractedText,
  PdfValidationError,
  ResumeValidationError,
  validatePdfUpload,
} from "@/lib/pdf/extract-text";

export const MAX_RESUME_BYTES = MAX_PDF_BYTES;
export const MIN_RESUME_TEXT_CHARS = MIN_PDF_TEXT_CHARS; // 80
export const MAX_RAW_TEXT_CHARS = MAX_EXTRACTED_TEXT_CHARS;

export type ResumeSourceType = "pdf" | "docx" | "raw_text";

const ALLOWED_DOCX_MIME_TYPES = new Set([
  "",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/octet-stream",
  "application/zip",
]);

/**
 * Verifies ZIP local file header (`PK\x03\x04`) required by valid `.docx` packages.
 */
export function hasDocxZipMagicBytes(bytes: Uint8Array): boolean {
  return (
    bytes.byteLength >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04
  );
}

export function detectResumeFileKind(meta: {
  name: string;
  type: string;
}): "pdf" | "docx" {
  const normalizedType = meta.type.trim().toLowerCase();
  const normalizedName = meta.name.trim().toLowerCase();

  if (
    normalizedType.startsWith("image/") ||
    /\.(png|jpe?g|webp|gif|bmp|tiff?)$/i.test(normalizedName)
  ) {
    throw new ResumeValidationError(
      "Image uploads and OCR are not supported. Please upload a text-selectable .pdf or .docx file, or paste your resume text.",
      415
    );
  }

  if (
    normalizedType === "application/msword" ||
    normalizedName.endsWith(".doc")
  ) {
    throw new ResumeValidationError(
      "Legacy binary .doc files are not supported. Please save as .docx or .pdf, or paste your resume text directly.",
      415
    );
  }

  if (
    normalizedType === "application/pdf" ||
    normalizedType === "application/x-pdf" ||
    normalizedName.endsWith(".pdf")
  ) {
    if (normalizedName && !normalizedName.endsWith(".pdf")) {
      throw new ResumeValidationError(
        "File extension does not match PDF MIME type. Please upload a valid .pdf or .docx file.",
        415
      );
    }
    return "pdf";
  }

  if (
    normalizedType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document" ||
    normalizedName.endsWith(".docx")
  ) {
    if (normalizedName && !normalizedName.endsWith(".docx")) {
      throw new ResumeValidationError(
        "File extension does not match Word (.docx) MIME type. Please upload a valid .docx file.",
        415
      );
    }
    return "docx";
  }

  throw new ResumeValidationError(
    "Unsupported file format. Please upload a text-selectable .pdf or .docx file, or paste your resume text.",
    415
  );
}

export function validateDocxUpload(
  meta: { name: string; type: string; size: number },
  bytes: Uint8Array
): void {
  const normalizedType = meta.type.trim().toLowerCase();
  const normalizedName = meta.name.trim().toLowerCase();

  if (normalizedType.startsWith("image/")) {
    throw new ResumeValidationError(
      "Image uploads and OCR are not supported. Please upload a .docx or text-selectable .pdf file.",
      415
    );
  }

  if (!ALLOWED_DOCX_MIME_TYPES.has(normalizedType)) {
    throw new ResumeValidationError(
      "Unsupported file type. Only .docx Word documents are accepted here.",
      415
    );
  }

  if (normalizedName && !normalizedName.endsWith(".docx")) {
    throw new ResumeValidationError(
      "Invalid file extension. Please upload a .docx file.",
      415
    );
  }

  if (meta.size <= 0 || bytes.byteLength <= 0) {
    throw new ResumeValidationError("Uploaded .docx file is empty.", 400);
  }

  if (meta.size > MAX_RESUME_BYTES || bytes.byteLength > MAX_RESUME_BYTES) {
    throw new ResumeValidationError(
      "DOCX file exceeds the 4 MiB upload limit.",
      413
    );
  }

  if (!hasDocxZipMagicBytes(bytes)) {
    throw new ResumeValidationError(
      "Invalid DOCX signature. Please upload a valid .docx Word document.",
      400
    );
  }
}

export async function extractTextFromDocxBuffer(
  bytes: Uint8Array,
  extractFn: (input: { buffer: Buffer }) => Promise<{ value: string }> = (input) =>
    mammoth.extractRawText(input)
): Promise<{
  text: string;
  nonWhitespaceChars: number;
}> {
  let rawValue = "";
  try {
    const result = await extractFn({ buffer: Buffer.from(bytes) });
    rawValue = result.value ?? "";
  } catch {
    throw new ResumeValidationError(
      "Could not read text from this .docx document. Ensure it is an unencrypted Word (.docx) file or paste your resume text directly.",
      422
    );
  }

  const { text, nonWhitespaceChars } = normalizeExtractedText(rawValue);
  if (text.length > MAX_EXTRACTED_TEXT_CHARS) {
    throw new ResumeValidationError("Word document text exceeds 40,000 characters. Import a shorter document.", 413);
  }
  if (nonWhitespaceChars < MIN_RESUME_TEXT_CHARS) {
    throw new ResumeValidationError(
      `This Word document contains too little selectable text (${nonWhitespaceChars} characters found; minimum ${MIN_RESUME_TEXT_CHARS} required). Ensure the resume is not embedded as an image, or paste your text directly.`,
      422
    );
  }

  return { text, nonWhitespaceChars };
}

export function normalizeAndValidateRawText(rawText: string): {
  text: string;
  nonWhitespaceChars: number;
} {
  if (rawText.length > MAX_RAW_TEXT_CHARS) {
    throw new ResumeValidationError(
      `Pasted resume text is too long (${rawText.length.toLocaleString()} characters; maximum ${MAX_RAW_TEXT_CHARS.toLocaleString()}).`,
      413
    );
  }

  const { text, nonWhitespaceChars } = normalizeExtractedText(rawText);
  if (nonWhitespaceChars === 0) {
    throw new ResumeValidationError(
      "Resume text is empty. Paste your resume content or upload a .pdf / .docx file.",
      400
    );
  }

  if (nonWhitespaceChars < MIN_RESUME_TEXT_CHARS) {
    throw new ResumeValidationError(
      `Please paste at least ${MIN_RESUME_TEXT_CHARS} non-whitespace characters (${nonWhitespaceChars} provided) so AI can accurately structure your resume.`,
      422
    );
  }

  return {
    text,
    nonWhitespaceChars,
  };
}

export async function extractResumeTextFromFile(
  meta: { name: string; type: string; size: number },
  bytes: Uint8Array
): Promise<{
  sourceType: "pdf" | "docx";
  text: string;
  totalPages: number | null;
  nonWhitespaceChars: number;
}> {
  const kind = detectResumeFileKind(meta);

  if (kind === "pdf") {
    validatePdfUpload(meta, bytes);
    const extracted = await extractTextFromPdfBuffer(bytes);
    return {
      sourceType: "pdf",
      text: extracted.text,
      totalPages: extracted.totalPages,
      nonWhitespaceChars: extracted.nonWhitespaceChars,
    };
  }

  validateDocxUpload(meta, bytes);
  await validateDocxArchive(bytes);
  const extracted = await extractTextFromDocxBuffer(bytes);
  return {
    sourceType: "docx",
    text: extracted.text,
    totalPages: null,
    nonWhitespaceChars: extracted.nonWhitespaceChars,
  };
}

export { PdfValidationError, ResumeValidationError };
