import { NextResponse } from "next/server";
import { DEFAULT_RESUME_TEMPLATE_ID } from "@/components/templates/registry";
import { IMPORT_BODY_LIMIT, readBoundedBody } from "@/lib/api/body";
import {
  TailoredResumeContentSchema,
  TemplateIdSchema,
} from "@/lib/ai/schemas";
import {
  apiErrorResponse,
  HttpError,
  verifyAuthenticatedRequest,
} from "@/lib/auth/verify";
import { inspectPdfBuffer } from "@/lib/pdf/inspect-pdf";
import { validateExtractedResumePdf } from "@/lib/resume/pdf-validator";
import { enforceQuota } from "@/lib/security/quota";
import type { PaperSize } from "@/types/resume";

export const runtime = "nodejs";
export const maxDuration = 30;

export async function POST(request: Request) {
  try {
    const authUser = await verifyAuthenticatedRequest(request, { includeProfile: false });
    await enforceQuota(request, "api", authUser);

    const contentType = (request.headers.get("content-type") ?? "").toLowerCase();
    if (!contentType.startsWith("multipart/form-data")) {
      throw new HttpError("Upload a PDF file alongside resume metadata.", 415);
    }

    const rawBody = await readBoundedBody(request, IMPORT_BODY_LIMIT);
    const formData = await new Response(rawBody, {
      headers: { "content-type": request.headers.get("content-type")! },
    }).formData();

    const fileEntry = formData.get("file");
    if (!(fileEntry instanceof File) || fileEntry.size === 0) {
      throw new HttpError("Attach a PDF resume to validate.", 400);
    }

    const rawContent = formData.get("resume_content");
    if (typeof rawContent !== "string" || !rawContent.trim()) {
      throw new HttpError("Missing structured resume payload for comparison.", 400);
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawContent);
    } catch {
      throw new HttpError("Invalid resume JSON payload.", 400);
    }

    const content = TailoredResumeContentSchema.parse(parsedJson);
    const templateRaw = formData.get("template_id");
    const templateId =
      typeof templateRaw === "string" && templateRaw
        ? TemplateIdSchema.parse(templateRaw)
        : DEFAULT_RESUME_TEMPLATE_ID;
    const paperRaw = formData.get("paper_size");
    const expectedPaperSize: PaperSize | undefined =
      paperRaw === "letter" ? "letter" : paperRaw === "a4" ? "a4" : undefined;

    const pdfBytes = new Uint8Array(await fileEntry.arrayBuffer());
    const inspection = await inspectPdfBuffer(pdfBytes);
    const report = validateExtractedResumePdf(content, inspection, {
      templateId,
      expectedPaperSize,
    });

    return NextResponse.json(
      { report },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    return apiErrorResponse(error);
  }
}
