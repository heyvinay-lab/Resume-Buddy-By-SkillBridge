"use client";

import { getFirebaseIdToken, isFirebaseClientConfigured } from "@/lib/firebase/client";
import type { ParsedResumeDraft } from "@/lib/ai/schemas";
import type {
  ApplicationStatus,
  ApplicationWithResume,
  DiffItem,
  MasterBankItem,
  MasterBankItemType,
  MasterBankMetadata,
  Profile,
  ResumeTemplateId,
  SpacingMode,
  TailoredResume,
  TailoredResumeContent,
} from "@/types/resume";

export class ApiClientError extends Error {
  readonly status: number;
  readonly details?: unknown;

  constructor(message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.details = details;
  }
}

export interface ApiFetchOptions extends RequestInit {
  onErrorToast?: (message: string) => void;
  skipAuth?: boolean;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { onErrorToast, skipAuth = false, headers: customHeaders, body, ...rest } =
    options;

  const buildHeaders = async (forceRefresh: boolean): Promise<Headers> => {
    const headers = new Headers(customHeaders);
    const isFormData =
      typeof FormData !== "undefined" && body instanceof FormData;

    if (!isFormData && body !== undefined && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }

    if (!skipAuth && isFirebaseClientConfigured()) {
      const token = await getFirebaseIdToken(forceRefresh);
      if (token) {
        headers.set("Authorization", `Bearer ${token}`);
      }
    }

    return headers;
  };

  let response = await fetch(path, {
    ...rest,
    body,
    headers: await buildHeaders(false),
  });

  // Retry once with a forced token refresh if Firebase ID token just expired
  if (response.status === 401 && !skipAuth && isFirebaseClientConfigured()) {
    const refreshedToken = await getFirebaseIdToken(true);
    if (refreshedToken) {
      response = await fetch(path, {
        ...rest,
        body,
        headers: await buildHeaders(true),
      });
    }
  }

  const rawText = await response.text();
  let parsed: unknown = null;
  if (rawText) {
    try {
      parsed = JSON.parse(rawText);
    } catch {
      parsed = null;
    }
  }

  if (!response.ok) {
    const errorObj =
      parsed && typeof parsed === "object"
        ? (parsed as { error?: string; details?: unknown })
        : {};
    const message =
      errorObj.error ||
      (response.status === 401
        ? "Your session is missing or expired. Please sign in again."
        : `Request failed with status ${response.status}.`);

    if (onErrorToast) {
      onErrorToast(message);
    }
    throw new ApiClientError(message, response.status, errorObj.details);
  }

  return parsed as T;
}

// ============================================================================
// Typed API Resource Helpers
// ============================================================================

export interface MasterBankResponse {
  status: string;
  profile: Profile;
  items: MasterBankItem[];
}

export interface MasterBankItemInput {
  item_type: MasterBankItemType;
  title: string;
  subtitle?: string | null;
  location?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  is_current?: boolean;
  bullets?: string[];
  tags?: string[];
  metadata?: MasterBankMetadata;
  sort_order?: number;
}

export type ProfileUpdatePayload = Partial<
  Pick<
    Profile,
    | "email"
    | "full_name"
    | "phone"
    | "location"
    | "linkedin_url"
    | "github_url"
    | "portfolio_url"
    | "summary"
    | "languages"
  >
>;

export function fetchMasterBank(onErrorToast?: (msg: string) => void) {
  return apiFetch<MasterBankResponse>("/api/master-bank", {
    method: "GET",
    onErrorToast,
  });
}

export function createMasterBankItems(
  payload:
    | MasterBankItemInput
    | { profile?: ProfileUpdatePayload; items: MasterBankItemInput[] },
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<MasterBankResponse>("/api/master-bank", {
    method: "POST",
    body: JSON.stringify(payload),
    onErrorToast,
  });
}

export function updateProfile(
  profile: ProfileUpdatePayload,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; profile: Profile }>("/api/master-bank", {
    method: "PATCH",
    body: JSON.stringify({ kind: "profile", profile }),
    onErrorToast,
  });
}

export function updateMasterBankItem(
  id: string,
  updates: Partial<MasterBankItemInput>,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; item: MasterBankItem }>("/api/master-bank", {
    method: "PATCH",
    body: JSON.stringify({ kind: "item", id, updates }),
    onErrorToast,
  });
}

export function reorderMasterBankItems(
  items: Array<{ id: string; sort_order: number }>,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; updated_count: number }>("/api/master-bank", {
    method: "PATCH",
    body: JSON.stringify({ kind: "reorder", items }),
    onErrorToast,
  });
}

export function deleteMasterBankItem(
  id: string,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; deleted_id: string }>(
    `/api/master-bank?id=${encodeURIComponent(id)}`,
    { method: "DELETE", onErrorToast }
  );
}

export interface IngestResumeResponse {
  status: string;
  source_type: "pdf" | "docx" | "raw_text";
  total_pages: number | null;
  extracted_char_count: number;
  provider_used: "gemini" | "groq";
  model: string;
  draft: ParsedResumeDraft;
  auto_saved: boolean;
  profile?: Profile;
  saved_items?: MasterBankItem[];
}

export type ParsePdfResponse = IngestResumeResponse;

export function ingestResume(
  input:
    | { file: File; autoSave?: boolean }
    | { rawText: string; autoSave?: boolean },
  onErrorToast?: (msg: string) => void
) {
  if ("file" in input) {
    const formData = new FormData();
    formData.append("file", input.file);
    if (input.autoSave) {
      formData.append("auto_save", "true");
    }
    return apiFetch<IngestResumeResponse>("/api/ingest-resume", {
      method: "POST",
      body: formData,
      onErrorToast,
    });
  }

  return apiFetch<IngestResumeResponse>("/api/ingest-resume", {
    method: "POST",
    body: JSON.stringify({
      raw_text: input.rawText,
      auto_save: Boolean(input.autoSave),
    }),
    onErrorToast,
  });
}

export function parseResumePdf(file: File, onErrorToast?: (msg: string) => void) {
  return ingestResume({ file, autoSave: false }, onErrorToast);
}

export interface TailorResumeRequest {
  company_name: string;
  role_title: string;
  job_description: string;
  job_url?: string;
  template_id?: ResumeTemplateId;
  spacing_mode?: SpacingMode;
}

export interface TailorResumeResponse {
  status: string;
  provider_used: "gemini" | "groq";
  model: string;
  matched_keywords: string[];
  resume: TailoredResume;
}

export function tailorResume(
  payload: TailorResumeRequest,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<TailorResumeResponse>("/api/tailor", {
    method: "POST",
    body: JSON.stringify(payload),
    onErrorToast,
  });
}

export function fetchResumes(onErrorToast?: (msg: string) => void) {
  return apiFetch<{ status: string; resumes: TailoredResume[] }>("/api/resumes", {
    method: "GET",
    onErrorToast,
  });
}

export function fetchResumeById(
  id: string,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; resume: TailoredResume }>(
    `/api/resumes/${encodeURIComponent(id)}`,
    { method: "GET", onErrorToast }
  );
}

export function patchResumeById(
  id: string,
  payload: {
    title?: string;
    template_id?: ResumeTemplateId;
    spacing_mode?: SpacingMode;
    diff_items?: DiffItem[];
    tailored_content?: TailoredResumeContent;
  },
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; resume: TailoredResume }>(
    `/api/resumes/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
      onErrorToast,
    }
  );
}

export function deleteResumeById(
  id: string,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; deleted_id: string }>(
    `/api/resumes/${encodeURIComponent(id)}`,
    { method: "DELETE", onErrorToast }
  );
}

export function fetchApplications(
  statusFilter?: ApplicationStatus | "All",
  onErrorToast?: (msg: string) => void
) {
  const qs =
    statusFilter && statusFilter !== "All"
      ? `?status=${encodeURIComponent(statusFilter)}`
      : "";
  return apiFetch<{ status: string; applications: ApplicationWithResume[] }>(
    `/api/applications${qs}`,
    { method: "GET", onErrorToast }
  );
}

export function createApplication(
  payload: {
    company_name: string;
    role_title: string;
    job_description?: string;
    job_url?: string | null;
    status?: ApplicationStatus;
    applied_at?: string | null;
    notes?: string | null;
    tailored_resume_id?: string | null;
  },
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; application: ApplicationWithResume }>(
    "/api/applications",
    {
      method: "POST",
      body: JSON.stringify(payload),
      onErrorToast,
    }
  );
}

export function patchApplicationById(
  id: string,
  payload: {
    company_name?: string;
    role_title?: string;
    job_description?: string;
    job_url?: string | null;
    status?: ApplicationStatus;
    applied_at?: string | null;
    notes?: string | null;
    tailored_resume_id?: string | null;
  },
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; application: ApplicationWithResume }>(
    `/api/applications/${encodeURIComponent(id)}`,
    {
      method: "PATCH",
      body: JSON.stringify(payload),
      onErrorToast,
    }
  );
}

export function deleteApplicationById(
  id: string,
  onErrorToast?: (msg: string) => void
) {
  return apiFetch<{ status: string; deleted_id: string }>(
    `/api/applications/${encodeURIComponent(id)}`,
    { method: "DELETE", onErrorToast }
  );
}
