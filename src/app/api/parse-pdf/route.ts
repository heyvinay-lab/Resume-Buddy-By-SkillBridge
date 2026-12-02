import { NextResponse } from "next/server";
import { apiErrorResponse, HttpError, verifyAuthenticatedRequest } from "@/lib/auth/verify";
import { buildPdfParsingPrompts } from "@/lib/ai/prompts";
import {
  AIExecutionError,
  AIProviderConfigError,
  generateStructuredJson,
} from "@/lib/ai/provider";
import {
  parsedResumeGeminiSchema,
  ParsedResumeDraftSchema,
} from "@/lib/ai/schemas";
import {
  extractTextFromPdfBuffer,
  PdfValidationError,
  validatePdfUpload,
} from "@/lib/pdf/extract-text";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    await verifyAuthenticatedRequest(request);

    let formData: FormData;
    try {
      formData = await request.formData();
    } catch {
      throw new HttpError(
        "Request must be multipart/form-data containing a 'file' PDF field.",
        400
      );
    }

    const fileEntry = formData.get("file");
    if (!(fileEntry instanceof File)) {
      throw new HttpError(
        "Missing 'file' upload. Only text-selectable .pdf files are accepted.",
        400
      );
    }

    const bytes = new Uint8Array(await fileEntry.arrayBuffer());
    validatePdfUpload(
      {
        name: fileEntry.name,
        type: fileEntry.type,
        size: fileEntry.size,
      },
      bytes
    );

    const extracted = await extractTextFromPdfBuffer(bytes);
    const { systemPrompt, userPrompt } = buildPdfParsingPrompts(extracted.text);

    const structured = await generateStructuredJson({
      systemPrompt,
      userPrompt,
      schema: ParsedResumeDraftSchema,
      geminiSchema: parsedResumeGeminiSchema,
      temperature: 0.1,
    });

    return NextResponse.json({
      status: "ok",
      total_pages: extracted.totalPages,
      extracted_char_count: extracted.nonWhitespaceChars,
      provider_used: structured.provider,
      model: structured.model,
      draft: structured.data,
    });
  } catch (error) {
    if (error instanceof PdfValidationError) {
      return NextResponse.json(
        { error: error.message },
        { status: error.status }
      );
    }
    if (error instanceof AIProviderConfigError) {
      return NextResponse.json(
        { error: "AI provider credentials are not configured on the server." },
        { status: 503 }
      );
    }
    if (error instanceof AIExecutionError) {
      return NextResponse.json(
        { error: "Failed to structure PDF resume text with AI providers." },
        { status: 502 }
      );
    }
    return apiErrorResponse(error);
  }
}
