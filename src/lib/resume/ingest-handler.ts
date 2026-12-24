import { NextResponse } from "next/server";
import { IMPORT_BODY_LIMIT, readBoundedBody } from "@/lib/api/body";
import { parseJsonBody } from "@/lib/api/helpers";
import { enforceQuota } from "@/lib/security/quota";
import { verifyImportedDraft } from "@/lib/ai/verify-import";
import { buildResumeParsingPrompts } from "@/lib/ai/prompts";
import {
  AIExecutionError,
  AIProviderConfigError,
  generateStructuredJson,
  type GenerateStructuredOptions,
  type GenerateStructuredResult,
} from "@/lib/ai/provider";
import { parsedResumeGeminiSchema } from "@/lib/ai/gemini-schemas";
import {
  type ParsedResumeDraft,
  ParsedResumeDraftSchema,
  ResumeRawTextIngestSchema,
} from "@/lib/ai/schemas";
import {
  apiErrorResponse,
  HttpError,
  verifyAuthenticatedRequest,
  type AuthenticatedUser,
} from "@/lib/auth/verify";
import {
  persistMasterBankEntries,
  sanitizeDraftForPersistence,
} from "@/lib/master-bank/persist";
import {
  extractResumeTextFromFile,
  normalizeAndValidateRawText,
  type ResumeSourceType,
  ResumeValidationError,
} from "@/lib/resume/extract-text";
import { getSupabaseServerClient } from "@/lib/supabase/server";
import type { MasterBankItem, Profile } from "@/types/resume";

interface ExtractedIngestionInput {
  sourceType: ResumeSourceType;
  text: string;
  totalPages: number | null;
  nonWhitespaceChars: number;
  autoSave: boolean;
}

async function extractRequestPayload(
  request: Request
): Promise<ExtractedIngestionInput> {
  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();

  if (contentType.includes("application/json")) {
    const rawJson = await parseJsonBody(request, 256 * 1024);
    const parsed = ResumeRawTextIngestSchema.parse(rawJson);
    const checked = normalizeAndValidateRawText(parsed.raw_text);
    return {
      sourceType: "raw_text",
      text: checked.text,
      totalPages: null,
      nonWhitespaceChars: checked.nonWhitespaceChars,
      autoSave: parsed.auto_save,
    };
  }

  if (!contentType.startsWith("multipart/form-data")) {
    throw new HttpError("Send a file or resume text.", 415);
  }
  const body = await readBoundedBody(request, IMPORT_BODY_LIMIT);
  let formData: FormData;
  try {
    formData = await new Response(body, { headers: { "content-type": request.headers.get("content-type")! } }).formData();
  } catch {
    throw new HttpError(
      "Request must be multipart/form-data (with 'file' or 'raw_text') or JSON ({ raw_text }).",
      400
    );
  }

  const autoSaveField = formData.get("auto_save");
  const autoSave =
    autoSaveField === "true" || autoSaveField === "1" || autoSaveField === "yes";

  const fileEntry = formData.get("file");
  if (fileEntry instanceof File && fileEntry.size > 0) {
    if (fileEntry.size > 4 * 1024 * 1024) {
      throw new HttpError("Resume file exceeds the 4 MiB upload limit.", 413);
    }
    const bytes = new Uint8Array(await fileEntry.arrayBuffer());
    const extracted = await extractResumeTextFromFile(
      {
        name: fileEntry.name,
        type: fileEntry.type,
        size: fileEntry.size,
      },
      bytes
    );

    return {
      sourceType: extracted.sourceType,
      text: extracted.text,
      totalPages: extracted.totalPages,
      nonWhitespaceChars: extracted.nonWhitespaceChars,
      autoSave,
    };
  }

  const rawTextEntry = formData.get("raw_text");
  if (typeof rawTextEntry === "string") {
    const checked = normalizeAndValidateRawText(rawTextEntry);
    return {
      sourceType: "raw_text",
      text: checked.text,
      totalPages: null,
      nonWhitespaceChars: checked.nonWhitespaceChars,
      autoSave,
    };
  }

  throw new HttpError(
    "Missing resume input. Upload a text-selectable .pdf/.docx 'file' or provide 'raw_text'.",
    400
  );
}

export interface IngestHandlerDeps {
  authenticate?: (request: Request) => Promise<AuthenticatedUser>;
  generateDraft?: (
    options: GenerateStructuredOptions<ParsedResumeDraft>
  ) => Promise<GenerateStructuredResult<ParsedResumeDraft>>;
  saveDraft?: (params: {
    authUser: AuthenticatedUser;
    draft: ParsedResumeDraft;
  }) => Promise<{ profile: Profile; items: MasterBankItem[] }>;
}

async function defaultSaveDraft({
  authUser,
  draft,
}: {
  authUser: AuthenticatedUser;
  draft: ParsedResumeDraft;
}): Promise<{ profile: Profile; items: MasterBankItem[] }> {
  const supabase = getSupabaseServerClient();

  const { data: maxRow, error: maxError } = await supabase
    .from("master_bank_items")
    .select("sort_order")
    .eq("user_id", authUser.uid)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle<{ sort_order: number }>();

  if (maxError) {
    throw new Error(
      `Failed to read Career Profile sort order: ${maxError.message}`
    );
  }

  const nextSortOrder = maxRow ? maxRow.sort_order + 1 : 0;
  const sanitized = sanitizeDraftForPersistence(
    draft,
    authUser.profile,
    nextSortOrder
  );

  return persistMasterBankEntries({
    supabase,
    userId: authUser.uid,
    currentProfile: authUser.profile,
    profileUpdates: sanitized.profileUpdates,
    items: sanitized.items,
  });
}

export async function handleResumeIngestionRequest(
  request: Request,
  deps: IngestHandlerDeps = {}
) {
  try {
    const authenticate = deps.authenticate ?? verifyAuthenticatedRequest;
    const generateDraft = deps.generateDraft ?? generateStructuredJson;
    const saveDraft = deps.saveDraft ?? defaultSaveDraft;

    const authUser = await authenticate(request);
    if (!deps.authenticate) await enforceQuota(request, "ai", authUser);
    const input = await extractRequestPayload(request);

    const { systemPrompt, userPrompt } = buildResumeParsingPrompts(
      input.text,
      input.sourceType
    );

    const structured = await generateDraft({
      systemPrompt,
      userPrompt,
      schema: ParsedResumeDraftSchema,
      geminiSchema: parsedResumeGeminiSchema,
      temperature: 0.1,
    });

    const draft = verifyImportedDraft(structured.data, input.text);
    if (input.autoSave) {
      const saved = await saveDraft({ authUser, draft });
      return NextResponse.json(
        {
          status: "ok",
          source_type: input.sourceType,
          total_pages: input.totalPages,
          extracted_char_count: input.nonWhitespaceChars,
          provider_used: structured.provider,
          model: structured.model,
          draft,
          auto_saved: true,
          profile: saved.profile,
          saved_items: saved.items,
        },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    return NextResponse.json(
      {
        status: "ok",
        source_type: input.sourceType,
        total_pages: input.totalPages,
        extracted_char_count: input.nonWhitespaceChars,
        provider_used: structured.provider,
        model: structured.model,
        draft,
        auto_saved: false,
      },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    if (error instanceof ResumeValidationError) {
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
        { error: "Failed to structure resume text with AI providers." },
        { status: 502 }
      );
    }
    return apiErrorResponse(error);
  }
}
